ALTER TABLE public.incomes
  ADD COLUMN month date NOT NULL DEFAULT (date_trunc('month', current_date)::date);
ALTER TABLE public.incomes
  ADD CONSTRAINT incomes_month_start CHECK (month = date_trunc('month', month)::date);
CREATE INDEX inc_h_month_idx ON public.incomes(household_id, month);

ALTER TABLE public.pots
  ADD COLUMN is_temporary boolean NOT NULL DEFAULT false,
  ADD COLUMN target_amount numeric(12,2),
  ADD COLUMN target_date date,
  ADD COLUMN archived_at timestamptz;
ALTER TABLE public.pots
  ADD CONSTRAINT pots_target_positive CHECK (target_amount IS NULL OR target_amount >= 0);
CREATE INDEX pots_active_idx ON public.pots(household_id, archived_at);

ALTER TABLE public.allocations
  ADD COLUMN month date NOT NULL DEFAULT (date_trunc('month', current_date)::date);
CREATE UNIQUE INDEX allocations_household_month_idx ON public.allocations(household_id, month);

ALTER TABLE public.transactions DROP CONSTRAINT transactions_kind_check;
ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_kind_check CHECK (kind IN ('expense','move','allocation','assign','balance'));

CREATE OR REPLACE FUNCTION public.assign_money(_account uuid, _pot uuid, _amount numeric, _desc text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a accounts; p pots;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Bedrag moet groter dan 0 zijn'; END IF;
  SELECT * INTO a FROM accounts WHERE id = _account FOR UPDATE;
  SELECT * INTO p FROM pots WHERE id = _pot FOR UPDATE;
  IF a.id IS NULL OR p.id IS NULL OR p.account_id <> a.id OR NOT is_member(a.household_id) THEN RAISE EXCEPTION 'Rekening of potje niet gevonden'; END IF;
  IF p.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Dit potje is gearchiveerd'; END IF;
  IF a.unassigned < _amount THEN RAISE EXCEPTION 'Onvoldoende niet-toegewezen saldo op deze rekening'; END IF;
  UPDATE accounts SET unassigned = unassigned - _amount WHERE id = a.id;
  UPDATE pots SET balance = balance + _amount WHERE id = p.id;
  INSERT INTO transactions(household_id, kind, to_pot_id, label, amount, description, created_by)
    VALUES (a.household_id, 'assign', p.id, a.name || ' → ' || p.name, _amount, nullif(trim(_desc),''), auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.set_account_balance(_account uuid, _balance numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a accounts; pot_total numeric; old_balance numeric; difference numeric;
BEGIN
  IF _balance IS NULL OR _balance < 0 THEN RAISE EXCEPTION 'Banksaldo moet nul of groter zijn'; END IF;
  SELECT * INTO a FROM accounts WHERE id = _account FOR UPDATE;
  IF a.id IS NULL OR NOT is_member(a.household_id) THEN RAISE EXCEPTION 'Rekening niet gevonden'; END IF;
  SELECT coalesce(sum(balance),0) INTO pot_total FROM pots WHERE account_id = a.id;
  old_balance := a.unassigned + pot_total;
  difference := _balance - old_balance;
  UPDATE accounts SET unassigned = _balance - pot_total WHERE id = a.id;
  IF difference <> 0 THEN
    INSERT INTO transactions(household_id, kind, label, amount, description, created_by)
      VALUES (a.household_id, 'balance', 'Banksaldo gecorrigeerd', abs(difference), 'Nieuw banksaldo: ' || trim(to_char(_balance, 'FM999999990.00')) || '; verschil gaat naar niet-toegewezen saldo', auth.uid());
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_expense(_tx uuid, _pot uuid, _amount numeric, _desc text, _date date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t transactions; old_p pots; new_p pots;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Bedrag moet groter dan 0 zijn'; END IF;
  SELECT * INTO t FROM transactions WHERE id = _tx FOR UPDATE;
  IF t.id IS NULL OR t.kind <> 'expense' OR NOT is_member(t.household_id) THEN RAISE EXCEPTION 'Uitgave niet gevonden'; END IF;
  SELECT * INTO old_p FROM pots WHERE id = t.pot_id FOR UPDATE;
  SELECT * INTO new_p FROM pots WHERE id = _pot FOR UPDATE;
  IF old_p.id IS NULL OR new_p.id IS NULL OR new_p.household_id <> t.household_id THEN RAISE EXCEPTION 'Potje niet gevonden'; END IF;
  IF new_p.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Kies een actief potje'; END IF;
  IF old_p.id = new_p.id THEN
    UPDATE pots SET balance = balance + t.amount - _amount WHERE id = old_p.id;
  ELSE
    UPDATE pots SET balance = balance + t.amount WHERE id = old_p.id;
    UPDATE pots SET balance = balance - _amount WHERE id = new_p.id;
  END IF;
  UPDATE transactions SET pot_id = new_p.id, label = new_p.name, amount = _amount,
    description = nullif(trim(_desc),''), tx_date = coalesce(_date, current_date) WHERE id = t.id;
END $$;

CREATE OR REPLACE FUNCTION public.delete_transaction(_tx uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t transactions; p pots; a accounts;
BEGIN
  SELECT * INTO t FROM transactions WHERE id = _tx FOR UPDATE;
  IF t.id IS NULL OR NOT is_member(t.household_id) THEN RAISE EXCEPTION 'Transactie niet gevonden'; END IF;
  IF t.kind = 'expense' AND t.pot_id IS NOT NULL THEN
    UPDATE pots SET balance = balance + t.amount WHERE id = t.pot_id;
  ELSIF t.kind = 'move' AND t.pot_id IS NOT NULL AND t.to_pot_id IS NOT NULL THEN
    UPDATE pots SET balance = balance - t.amount WHERE id = t.to_pot_id;
    UPDATE pots SET balance = balance + t.amount WHERE id = t.pot_id;
  ELSIF t.kind = 'assign' AND t.to_pot_id IS NOT NULL THEN
    SELECT * INTO p FROM pots WHERE id = t.to_pot_id FOR UPDATE;
    SELECT * INTO a FROM accounts WHERE id = p.account_id FOR UPDATE;
    IF p.id IS NULL OR a.id IS NULL THEN RAISE EXCEPTION 'Potje of rekening niet gevonden'; END IF;
    UPDATE pots SET balance = balance - t.amount WHERE id = p.id;
    UPDATE accounts SET unassigned = unassigned + t.amount WHERE id = a.id;
  ELSE
    RAISE EXCEPTION 'Dit type transactie kan niet worden verwijderd';
  END IF;
  DELETE FROM transactions WHERE id = t.id;
END $$;

CREATE OR REPLACE FUNCTION public.archive_pot(_pot uuid, _to uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p pots; dest pots; a accounts;
BEGIN
  SELECT * INTO p FROM pots WHERE id = _pot FOR UPDATE;
  IF p.id IS NULL OR NOT is_member(p.household_id) THEN RAISE EXCEPTION 'Potje niet gevonden'; END IF;
  IF p.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Dit potje is al gearchiveerd'; END IF;
  IF p.balance < 0 THEN RAISE EXCEPTION 'Zet het negatieve saldo eerst weer op nul of hoger'; END IF;
  SELECT * INTO a FROM accounts WHERE id = p.account_id FOR UPDATE;
  IF _to IS NOT NULL THEN
    IF _to = p.id THEN RAISE EXCEPTION 'Kies een ander potje'; END IF;
    SELECT * INTO dest FROM pots WHERE id = _to FOR UPDATE;
    IF dest.id IS NULL OR dest.household_id <> p.household_id OR dest.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Doelpotje niet gevonden'; END IF;
  END IF;
  IF p.balance > 0 AND dest.id IS NOT NULL THEN
    UPDATE pots SET balance = balance + p.balance WHERE id = dest.id;
  ELSIF p.balance > 0 THEN
    UPDATE accounts SET unassigned = unassigned + p.balance WHERE id = a.id;
  END IF;
  UPDATE pots SET balance = 0, monthly_budget = 0, archived_at = now() WHERE id = p.id;
  IF p.balance > 0 THEN
    INSERT INTO transactions(household_id, kind, pot_id, to_pot_id, label, amount, description, created_by)
      VALUES (p.household_id, 'move', p.id, dest.id, p.name || ' → ' || coalesce(dest.name, a.name || ' (buffer)'), p.balance, 'Restsaldo bij archiveren', auth.uid());
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.delete_account(_account uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a accounts;
BEGIN
  SELECT * INTO a FROM accounts WHERE id = _account FOR UPDATE;
  IF a.id IS NULL OR NOT is_member(a.household_id) THEN RAISE EXCEPTION 'Rekening niet gevonden'; END IF;
  IF EXISTS (SELECT 1 FROM pots WHERE account_id = a.id) THEN RAISE EXCEPTION 'Verwijder of verplaats eerst alle potjes van deze rekening'; END IF;
  IF a.unassigned <> 0 THEN RAISE EXCEPTION 'Zet het banksaldo eerst op nul'; END IF;
  DELETE FROM accounts WHERE id = a.id;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_month_allocation(_hid uuid, _month date) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc numeric; bud numeric; surplus numeric; half numeric; det jsonb; m date; h households;
BEGIN
  IF NOT is_member(_hid) THEN RAISE EXCEPTION 'Geen toegang'; END IF;
  m := date_trunc('month', coalesce(_month, current_date))::date;
  SELECT * INTO h FROM households WHERE id = _hid FOR UPDATE;
  IF EXISTS (SELECT 1 FROM allocations WHERE household_id = _hid AND month = m) THEN RAISE EXCEPTION 'Deze maand is al afgesloten'; END IF;
  SELECT coalesce(sum(amount),0) INTO inc FROM incomes WHERE household_id = _hid AND month = m;
  SELECT coalesce(sum(monthly_budget),0) INTO bud FROM pots WHERE household_id = _hid AND archived_at IS NULL;
  surplus := greatest(inc - bud, 0);
  half := round(surplus / 2, 2);
  IF bud + surplus <= 0 THEN RAISE EXCEPTION 'Voeg eerst inkomsten of maandbudgetten toe'; END IF;
  SELECT jsonb_build_object('income', inc, 'budgeted', bud, 'surplus', surplus, 'perPerson', half, 'month', m,
    'pots', coalesce(jsonb_agg(jsonb_build_object('name', name, 'amount', monthly_budget)) FILTER (WHERE monthly_budget > 0), '[]'::jsonb))
    INTO det FROM pots WHERE household_id = _hid AND archived_at IS NULL;
  UPDATE pots SET balance = balance + monthly_budget WHERE household_id = _hid AND archived_at IS NULL AND monthly_budget > 0;
  IF half > 0 THEN
    UPDATE accounts SET unassigned = unassigned + half WHERE household_id = _hid AND owner_partner IN (1,2);
  END IF;
  INSERT INTO allocations(household_id, total, details, created_by, month) VALUES (_hid, bud + surplus, det, auth.uid(), m);
  INSERT INTO transactions(household_id, kind, label, amount, description, created_by)
    VALUES (_hid, 'allocation', 'Maandafsluiting', bud + surplus, 'Potjes aangevuld en spaaroverschot verdeeld', auth.uid());
  RETURN bud + surplus;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_allocation(_hid uuid) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN confirm_month_allocation(_hid, date_trunc('month', current_date)::date);
END $$;

CREATE OR REPLACE FUNCTION public.load_demo(_hid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; v uuid; p1 uuid; p2 uuid;
BEGIN
  IF NOT is_member(_hid) THEN RAISE EXCEPTION 'Geen toegang'; END IF;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Gezamenlijke Spaarrekening',150) RETURNING id INTO g;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Spaarrekening Vaste Lasten',0) RETURNING id INTO v;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Persoonlijke Spaarrekening Partner 1',1,3200) RETURNING id INTO p1;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Persoonlijke Spaarrekening Partner 2',2,4100) RETURNING id INTO p2;
  INSERT INTO pots(household_id,account_id,name,icon,color,balance,monthly_budget) VALUES
    (_hid,g,'Dieren','🐾','amber',340,200),
    (_hid,g,'Activiteiten','🎟️','sky',120,100),
    (_hid,g,'Kapper','✂️','rose',85,70),
    (_hid,g,'Boodschappen','🛒','emerald',410,600),
    (_hid,v,'Energie & water','💡','violet',180,180),
    (_hid,v,'Verzekeringen','🛡️','slate',650,650);
  INSERT INTO pots(household_id,account_id,name,icon,color,balance,monthly_budget,is_temporary,target_amount,target_date)
    VALUES (_hid,g,'Vakantie Italië','🏖️','sky',250,100,true,1200,(date_trunc('month', current_date) + interval '6 months')::date);
  INSERT INTO incomes(household_id,name,amount,month) VALUES
    (_hid,'Loon Partner 1',1700,date_trunc('month', current_date)::date),
    (_hid,'Loon Partner 2',1600,date_trunc('month', current_date)::date),
    (_hid,'Extra inkomsten',200,date_trunc('month', current_date)::date);
END $$;

REVOKE EXECUTE ON FUNCTION public.assign_money(uuid,uuid,numeric,text), public.set_account_balance(uuid,numeric), public.update_expense(uuid,uuid,numeric,text,date), public.delete_transaction(uuid), public.archive_pot(uuid,uuid), public.delete_account(uuid), public.confirm_month_allocation(uuid,date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.assign_money(uuid,uuid,numeric,text), public.set_account_balance(uuid,numeric), public.update_expense(uuid,uuid,numeric,text,date), public.delete_transaction(uuid), public.archive_pot(uuid,uuid), public.delete_account(uuid), public.confirm_month_allocation(uuid,date) TO authenticated;