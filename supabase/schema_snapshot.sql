


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."check_room_availability"("p_room" "text", "p_event_date" "date") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  select
    not exists (
      select 1
      from public.allocations a
      where lower(trim(a.room)) = lower(trim(p_room))
        and a.event_date = p_event_date
        and a.status = 'confirmed'
    )
    and not exists (
      select 1
      from public.blackout_dates b
      where b.event_date = p_event_date
        and (
          b.room = '*'
          or lower(trim(b.room)) = lower(trim(p_room))
        )
    );
$$;


ALTER FUNCTION "public"."check_room_availability"("p_room" "text", "p_event_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."confirm_accepted_quote"("p_quote_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
declare
  v_reference text;
  v_room text;
  v_event_date date;
  v_time_slot text;
  v_quote_status text;
  v_valid_until timestamptz;
  v_deposit_required numeric(12, 2);
  v_deposit_verified numeric(12, 2);
  v_allocation_id uuid;
begin
  if auth.uid() is distinct from
    '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::uuid
  then
    raise exception 'Designated staff authorization required'
      using errcode = '42501';
  end if;

  select
    q.inquiry_reference,
    q.status,
    q.valid_until,
    coalesce(q.deposit_required_pkr, 0),
    i.room,
    i.event_date,
    i.time_slot
  into
    v_reference,
    v_quote_status,
    v_valid_until,
    v_deposit_required,
    v_room,
    v_event_date,
    v_time_slot
  from public.quotes q
  join public.inquiries i
    on i.reference = q.inquiry_reference
  where q.id = p_quote_id
  for update of q, i;

  if not found then
    return jsonb_build_object(
      'success', false,
      'message', 'Quote or inquiry not found.'
    );
  end if;

  if v_quote_status <> 'accepted' then
    return jsonb_build_object(
      'success', false,
      'message', 'Only accepted quotes can be confirmed.'
    );
  end if;

  if v_valid_until is null or v_valid_until <= now() then
    return jsonb_build_object(
      'success', false,
      'message', 'The quote has expired.'
    );
  end if;

  select coalesce(sum(d.amount_pkr), 0)::numeric(12, 2)
  into v_deposit_verified
  from public.manual_deposit_verifications d
  where d.quote_id = p_quote_id;

  if v_deposit_verified < v_deposit_required then
    return jsonb_build_object(
      'success', false,
      'message', 'The required deposit has not been fully verified.',
      'verified_total_pkr', v_deposit_verified,
      'deposit_required_pkr', v_deposit_required
    );
  end if;

  select a.id
  into v_allocation_id
  from public.allocations a
  where a.inquiry_reference = v_reference
    and a.status = 'confirmed'
  limit 1;

  if found then
    return jsonb_build_object(
      'success', true,
      'message', 'This booking is already confirmed.',
      'allocationId', v_allocation_id
    );
  end if;

  -- Reject a blackout for this room or a venue-wide "*" blackout.
  if exists (
    select 1
    from public.blackout_dates b
    where b.event_date = v_event_date
      and (
        trim(b.room) = '*'
        or lower(trim(b.room)) = lower(trim(v_room))
      )
  ) then
    return jsonb_build_object(
      'success', false,
      'message', 'This room is blocked for the selected date.'
    );
  end if;

  if exists (
    select 1
    from public.allocations a
    where lower(trim(a.room)) = lower(trim(v_room))
      and a.event_date = v_event_date
      and a.status = 'confirmed'
  ) then
    return jsonb_build_object(
      'success', false,
      'message', 'This room already has a confirmed booking on that date.'
    );
  end if;

  insert into public.allocations (
    room,
    event_date,
    time_slot,
    status,
    inquiry_reference,
    confirmed_by,
    confirmed_at
  )
  values (
    v_room,
    v_event_date,
    coalesce(nullif(trim(v_time_slot), ''), 'Full Day'),
    'confirmed',
    v_reference,
    auth.uid(),
    now()
  )
  returning id into v_allocation_id;

  return jsonb_build_object(
    'success', true,
    'message', 'Booking confirmed.',
    'allocationId', v_allocation_id
  );

exception
  when unique_violation then
    return jsonb_build_object(
      'success', false,
      'message', 'Another booking was confirmed for this room and date.'
    );
end;
$$;


ALTER FUNCTION "public"."confirm_accepted_quote"("p_quote_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_manual_deposit_status"("p_quote_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
declare
  v_required numeric(12, 2);
  v_verified numeric(12, 2);
begin
  if auth.uid() is distinct from '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::uuid then
    raise exception 'Designated staff authorization required' using errcode = '42501';
  end if;

  select coalesce(q.deposit_required_pkr, 0)
    into v_required
  from public.quotes q
  where q.id = p_quote_id
    and q.status = 'accepted';

  if not found then
    return jsonb_build_object('success', false, 'message', 'Accepted quote not found.');
  end if;

  select coalesce(sum(d.amount_pkr), 0)::numeric(12, 2)
    into v_verified
  from public.manual_deposit_verifications d
  where d.quote_id = p_quote_id;

  return jsonb_build_object(
    'success', true,
    'verified_total_pkr', v_verified,
    'deposit_required_pkr', v_required
  );
end;
$$;


ALTER FUNCTION "public"."get_manual_deposit_status"("p_quote_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_manual_deposit"("p_quote_id" "uuid", "p_amount_pkr" numeric, "p_payment_reference" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
declare
  v_quote_status text;
  v_required numeric(12, 2);
  v_paid numeric(12, 2);
  v_amount numeric(12, 2);
  v_reference text;
  v_total numeric(12, 2);
begin
  if auth.uid() is distinct from '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::uuid then
    raise exception 'Designated staff authorization required' using errcode = '42501';
  end if;

  if p_quote_id is null
     or p_amount_pkr is null
     or p_amount_pkr <= 0
     or p_amount_pkr > 9999999999.99 then
    return jsonb_build_object('success', false, 'message', 'Enter a valid positive deposit amount.');
  end if;

  v_amount := round(p_amount_pkr, 2);
  v_reference := nullif(trim(p_payment_reference), '');

  if v_reference is null or length(v_reference) > 200 then
    return jsonb_build_object('success', false, 'message', 'Enter a valid bank transfer reference.');
  end if;

  select q.status, coalesce(q.deposit_required_pkr, 0)
    into v_quote_status, v_required
  from public.quotes q
  where q.id = p_quote_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Quote not found.');
  end if;

  if v_quote_status <> 'accepted' then
    return jsonb_build_object('success', false, 'message', 'Only accepted quotes can have deposits recorded.');
  end if;

  if v_required <= 0 then
    return jsonb_build_object('success', false, 'message', 'This quote does not require a deposit.');
  end if;

  select coalesce(sum(d.amount_pkr), 0)::numeric(12, 2)
    into v_paid
  from public.manual_deposit_verifications d
  where d.quote_id = p_quote_id;

  if v_paid + v_amount > v_required then
    return jsonb_build_object(
      'success', false,
      'message', 'Deposit amount exceeds the remaining required amount.',
      'verified_total_pkr', v_paid,
      'deposit_required_pkr', v_required
    );
  end if;

  insert into public.manual_deposit_verifications (
    quote_id, amount_pkr, payment_reference, verified_by
  ) values (
    p_quote_id, v_amount, v_reference, auth.uid()
  );

  v_total := v_paid + v_amount;

  return jsonb_build_object(
    'success', true,
    'message', case
      when v_total >= v_required then 'Required deposit fully verified.'
      else 'Deposit payment recorded; additional deposit remains due.'
    end,
    'verified_total_pkr', v_total,
    'deposit_required_pkr', v_required
  );

exception
  when unique_violation then
    return jsonb_build_object('success', false, 'message', 'That payment reference has already been recorded.');
end;
$$;


ALTER FUNCTION "public"."verify_manual_deposit"("p_quote_id" "uuid", "p_amount_pkr" numeric, "p_payment_reference" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."allocations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "room" "text" NOT NULL,
    "event_date" "date" NOT NULL,
    "status" "text" DEFAULT 'confirmed'::"text" NOT NULL,
    "inquiry_reference" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "time_slot" "text",
    "confirmed_by" "uuid",
    "confirmed_at" timestamp with time zone,
    CONSTRAINT "allocations_status_check" CHECK (("status" = ANY (ARRAY['hold'::"text", 'confirmed'::"text", 'blackout'::"text"])))
);


ALTER TABLE "public"."allocations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blackout_dates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "room" "text" NOT NULL,
    "event_date" "date" NOT NULL,
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."blackout_dates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inquiries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reference" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "phone" "text",
    "event_type" "text" NOT NULL,
    "room" "text",
    "guests" integer,
    "event_date" "date" NOT NULL,
    "notes" "text",
    "status" "text" DEFAULT 'new'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "time_slot" "text"
);


ALTER TABLE "public"."inquiries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."manual_deposit_verifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "quote_id" "uuid" NOT NULL,
    "amount_pkr" numeric(12,2) NOT NULL,
    "payment_reference" "text" NOT NULL,
    "verified_by" "uuid" NOT NULL,
    "verified_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "manual_deposit_verifications_amount_pkr_check" CHECK (("amount_pkr" > (0)::numeric))
);


ALTER TABLE "public"."manual_deposit_verifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."quotes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "inquiry_reference" "text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "status" "text" DEFAULT 'sent'::"text" NOT NULL,
    "base_rental_pkr" numeric(12,2) NOT NULL,
    "cleaning_deposit_pkr" numeric(12,2) DEFAULT 0 NOT NULL,
    "service_charge_pkr" numeric(12,2) DEFAULT 0 NOT NULL,
    "total_amount_pkr" numeric(12,2) GENERATED ALWAYS AS ((("base_rental_pkr" + "cleaning_deposit_pkr") + "service_charge_pkr")) STORED,
    "deposit_required_pkr" numeric(12,2) DEFAULT 0 NOT NULL,
    "valid_until" timestamp with time zone NOT NULL,
    "line_items" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "terms" "text" DEFAULT 'Quote valid for 48 hours. Subject to venue availability upon acceptance.'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_email" "text",
    "accepted_at" timestamp with time zone,
    "accepted_by_email" "text",
    CONSTRAINT "quotes_base_rental_pkr_check" CHECK (("base_rental_pkr" >= (0)::numeric)),
    CONSTRAINT "quotes_cleaning_deposit_pkr_check" CHECK (("cleaning_deposit_pkr" >= (0)::numeric)),
    CONSTRAINT "quotes_deposit_required_pkr_check" CHECK (("deposit_required_pkr" >= (0)::numeric)),
    CONSTRAINT "quotes_service_charge_pkr_check" CHECK (("service_charge_pkr" >= (0)::numeric)),
    CONSTRAINT "quotes_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'sent'::"text", 'accepted'::"text", 'expired'::"text", 'superseded'::"text"])))
);


ALTER TABLE "public"."quotes" OWNER TO "postgres";


ALTER TABLE ONLY "public"."allocations"
    ADD CONSTRAINT "allocations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blackout_dates"
    ADD CONSTRAINT "blackout_dates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inquiries"
    ADD CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inquiries"
    ADD CONSTRAINT "inquiries_reference_key" UNIQUE ("reference");



ALTER TABLE ONLY "public"."manual_deposit_verifications"
    ADD CONSTRAINT "manual_deposit_verifications_payment_reference_key" UNIQUE ("payment_reference");



ALTER TABLE ONLY "public"."manual_deposit_verifications"
    ADD CONSTRAINT "manual_deposit_verifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."quotes"
    ADD CONSTRAINT "quotes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."quotes"
    ADD CONSTRAINT "unique_inquiry_version" UNIQUE ("inquiry_reference", "version");



ALTER TABLE ONLY "public"."allocations"
    ADD CONSTRAINT "unique_room_date" UNIQUE ("room", "event_date");



CREATE UNIQUE INDEX "allocations_one_confirmed_room_per_day" ON "public"."allocations" USING "btree" ("room", "event_date") WHERE ("status" = 'confirmed'::"text");



CREATE UNIQUE INDEX "unique_confirmed_allocation_idx" ON "public"."allocations" USING "btree" ("room", "event_date", "time_slot") WHERE ("status" = 'confirmed'::"text");



ALTER TABLE ONLY "public"."allocations"
    ADD CONSTRAINT "allocations_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."allocations"
    ADD CONSTRAINT "allocations_inquiry_reference_fkey" FOREIGN KEY ("inquiry_reference") REFERENCES "public"."inquiries"("reference") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."manual_deposit_verifications"
    ADD CONSTRAINT "manual_deposit_verifications_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."quotes"
    ADD CONSTRAINT "quotes_inquiry_reference_fkey" FOREIGN KEY ("inquiry_reference") REFERENCES "public"."inquiries"("reference") ON DELETE CASCADE;



CREATE POLICY "Anyone can read allocations" ON "public"."allocations" FOR SELECT TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



CREATE POLICY "Customers can accept own sent quote" ON "public"."quotes" FOR UPDATE TO "authenticated" USING ((("lower"("customer_email") = "lower"(( SELECT ("auth"."jwt"() ->> 'email'::"text")))) AND ("status" = 'sent'::"text"))) WITH CHECK ((("lower"("customer_email") = "lower"(( SELECT ("auth"."jwt"() ->> 'email'::"text")))) AND ("status" = 'accepted'::"text")));



CREATE POLICY "Customers can read own quotes" ON "public"."quotes" FOR SELECT TO "authenticated" USING ((("lower"("customer_email") = "lower"(( SELECT ("auth"."jwt"() ->> 'email'::"text")))) AND ("status" = ANY (ARRAY['sent'::"text", 'accepted'::"text", 'expired'::"text"]))));



CREATE POLICY "Designated staff can manage allocations" ON "public"."allocations" TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid")) WITH CHECK (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



CREATE POLICY "Designated staff can manage blackouts" ON "public"."blackout_dates" TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid")) WITH CHECK (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



CREATE POLICY "Designated staff can manage quotes" ON "public"."quotes" TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid")) WITH CHECK (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



CREATE POLICY "Designated staff can update inquiry status" ON "public"."inquiries" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid")) WITH CHECK ((("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid") AND ("status" = ANY (ARRAY['new'::"text", 'quote_sent'::"text", 'declined'::"text", 'archived'::"text"]))));



CREATE POLICY "Only designated staff can read inquiries" ON "public"."inquiries" FOR SELECT TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



CREATE POLICY "Public can submit new inquiries" ON "public"."inquiries" FOR INSERT TO "anon" WITH CHECK (("status" = 'new'::"text"));



CREATE POLICY "Signed-in users can submit new inquiries" ON "public"."inquiries" FOR INSERT TO "authenticated" WITH CHECK (("status" = 'new'::"text"));



CREATE POLICY "Staff can manage allocations" ON "public"."allocations" TO "authenticated" USING (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid")) WITH CHECK (("auth"."uid"() = '8915655f-3fdf-4159-91b5-5897ca2a5f1b'::"uuid"));



ALTER TABLE "public"."allocations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."blackout_dates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inquiries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."manual_deposit_verifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."quotes" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."check_room_availability"("p_room" "text", "p_event_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."check_room_availability"("p_room" "text", "p_event_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_room_availability"("p_room" "text", "p_event_date" "date") TO "anon";



REVOKE ALL ON FUNCTION "public"."confirm_accepted_quote"("p_quote_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."confirm_accepted_quote"("p_quote_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."get_manual_deposit_status"("p_quote_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_manual_deposit_status"("p_quote_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."verify_manual_deposit"("p_quote_id" "uuid", "p_amount_pkr" numeric, "p_payment_reference" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."verify_manual_deposit"("p_quote_id" "uuid", "p_amount_pkr" numeric, "p_payment_reference" "text") TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."allocations" TO "anon";
GRANT ALL ON TABLE "public"."allocations" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."allocations" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."blackout_dates" TO "anon";
GRANT ALL ON TABLE "public"."blackout_dates" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."blackout_dates" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."inquiries" TO "service_role";
GRANT SELECT,INSERT ON TABLE "public"."inquiries" TO "authenticated";
GRANT INSERT ON TABLE "public"."inquiries" TO "anon";



GRANT INSERT("reference") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("reference") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("full_name") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("full_name") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("email") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("email") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("phone") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("phone") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("event_type") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("event_type") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("room") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("room") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("guests") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("guests") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("event_date") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("event_date") ON TABLE "public"."inquiries" TO "authenticated";



GRANT INSERT("notes") ON TABLE "public"."inquiries" TO "anon";
GRANT INSERT("notes") ON TABLE "public"."inquiries" TO "authenticated";



GRANT UPDATE("status") ON TABLE "public"."inquiries" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."manual_deposit_verifications" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quotes" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."quotes" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quotes" TO "service_role";



GRANT UPDATE("status") ON TABLE "public"."quotes" TO "authenticated";



GRANT UPDATE("accepted_at") ON TABLE "public"."quotes" TO "authenticated";



GRANT UPDATE("accepted_by_email") ON TABLE "public"."quotes" TO "authenticated";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";







