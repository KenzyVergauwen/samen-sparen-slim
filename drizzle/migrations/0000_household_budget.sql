
CREATE TABLE public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Ons huishouden',
  partner1_name text NOT NULL DEFAULT 'Partner 1',
  partner2_name text NOT NULL DEFAULT 'Partner 2',
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text),1,6)),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.household_members (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  email text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id)
);
CREATE INDEX hm_user_idx ON public.household_members(user_id);
CREATE TABLE public.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  owner_partner smallint CHECK (owner_partner IN (1,2)),
  unassigned numeric(12,2) NOT NULL DEFAULT 0,
  goal_target numeric(12,2) NOT NULL DEFAULT 10000 CHECK (goal_target >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX acc_h_idx ON public.accounts(household_id);
CREATE TABLE public.pots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon text NOT NULL DEFAULT '💰',
  color text NOT NULL DEFAULT 'emerald',
  balance numeric(12,2) NOT NULL DEFAULT 0,
  monthly_budget numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_budget >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pots_h_idx ON public.pots(household_id);
CREATE INDEX pots_a_idx ON public.pots(account_id);
CREATE TABLE public.incomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inc_h_idx ON public.incomes(household_id);
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('expense','move','allocation')),
  pot_id uuid REFERENCES public.pots(id) ON DELETE SET NULL,
  to_pot_id uuid REFERENCES public.pots(id) ON DELETE SET NULL,
  label text,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  description text,
  tx_date date NOT NULL DEFAULT current_date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tx_h_idx ON public.transactions(household_id, created_at DESC);
CREATE INDEX tx_p_idx ON public.transactions(pot_id);
CREATE INDEX tx_tp_idx ON public.transactions(to_pot_id);
CREATE TABLE public.allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  total numeric(12,2) NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX al_h_idx ON public.allocations(household_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.households, public.household_members, public.accounts, public.pots, public.incomes, public.transactions, public.allocations TO authenticated;
GRANT ALL ON public.households, public.household_members, public.accounts, public.pots, public.incomes, public.transactions, public.allocations TO service_role;

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allocations ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_member(_hid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.household_members WHERE household_id = _hid AND user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated;

CREATE POLICY "Leden lezen huishouden" ON public.households FOR SELECT TO authenticated USING (public.is_member(id));
CREATE POLICY "Leden wijzigen huishouden" ON public.households FOR UPDATE TO authenticated USING (public.is_member(id)) WITH CHECK (public.is_member(id));
CREATE POLICY "Leden zien leden" ON public.household_members FOR SELECT TO authenticated USING (public.is_member(household_id));

CREATE POLICY "m sel" ON public.accounts FOR SELECT TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m ins" ON public.accounts FOR INSERT TO authenticated WITH CHECK (public.is_member(household_id));
CREATE POLICY "m upd" ON public.accounts FOR UPDATE TO authenticated USING (public.is_member(household_id)) WITH CHECK (public.is_member(household_id));
CREATE POLICY "m del" ON public.accounts FOR DELETE TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m sel" ON public.pots FOR SELECT TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m ins" ON public.pots FOR INSERT TO authenticated WITH CHECK (public.is_member(household_id));
CREATE POLICY "m upd" ON public.pots FOR UPDATE TO authenticated USING (public.is_member(household_id)) WITH CHECK (public.is_member(household_id));
CREATE POLICY "m del" ON public.pots FOR DELETE TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m sel" ON public.incomes FOR SELECT TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m ins" ON public.incomes FOR INSERT TO authenticated WITH CHECK (public.is_member(household_id));
CREATE POLICY "m upd" ON public.incomes FOR UPDATE TO authenticated USING (public.is_member(household_id)) WITH CHECK (public.is_member(household_id));
CREATE POLICY "m del" ON public.incomes FOR DELETE TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m sel" ON public.transactions FOR SELECT TO authenticated USING (public.is_member(household_id));
CREATE POLICY "m sel" ON public.allocations FOR SELECT TO authenticated USING (public.is_member(household_id));

-- RPCs
CREATE OR REPLACE FUNCTION public.create_household(_name text, _p1 text, _p2 text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  INSERT INTO households(name, partner1_name, partner2_name, created_by)
    VALUES (coalesce(nullif(trim(_name),''),'Ons huishouden'), coalesce(nullif(trim(_p1),''),'Partner 1'), coalesce(nullif(trim(_p2),''),'Partner 2'), auth.uid())
    RETURNING id INTO hid;
  INSERT INTO household_members(household_id, user_id, email) VALUES (hid, auth.uid(), auth.jwt()->>'email');
  RETURN hid;
END $$;

CREATE OR REPLACE FUNCTION public.join_household(_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE hid uuid; cnt int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  SELECT id INTO hid FROM households WHERE invite_code = upper(trim(_code));
  IF hid IS NULL THEN RAISE EXCEPTION 'Ongeldige uitnodigingscode'; END IF;
  SELECT count(*) INTO cnt FROM household_members WHERE household_id = hid;
  IF cnt >= 2 AND NOT EXISTS (SELECT 1 FROM household_members WHERE household_id=hid AND user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Dit huishouden heeft al twee partners';
  END IF;
  INSERT INTO household_members(household_id, user_id, email) VALUES (hid, auth.uid(), auth.jwt()->>'email') ON CONFLICT DO NOTHING;
  RETURN hid;
END $$;

CREATE OR REPLACE FUNCTION public.record_expense(_pot uuid, _amount numeric, _desc text, _date date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p pots;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Bedrag moet groter dan 0 zijn'; END IF;
  SELECT * INTO p FROM pots WHERE id = _pot FOR UPDATE;
  IF p.id IS NULL OR NOT is_member(p.household_id) THEN RAISE EXCEPTION 'Potje niet gevonden'; END IF;
  UPDATE pots SET balance = balance - _amount WHERE id = _pot;
  INSERT INTO transactions(household_id, kind, pot_id, label, amount, description, tx_date, created_by)
    VALUES (p.household_id, 'expense', _pot, p.name, _amount, nullif(trim(_desc),''), coalesce(_date, current_date), auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.move_money(_from uuid, _to uuid, _amount numeric, _desc text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a pots; b pots;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Bedrag moet groter dan 0 zijn'; END IF;
  IF _from = _to THEN RAISE EXCEPTION 'Kies twee verschillende potjes'; END IF;
  SELECT * INTO a FROM pots WHERE id = _from FOR UPDATE;
  SELECT * INTO b FROM pots WHERE id = _to FOR UPDATE;
  IF a.id IS NULL OR b.id IS NULL OR a.household_id <> b.household_id OR NOT is_member(a.household_id) THEN RAISE EXCEPTION 'Potje niet gevonden'; END IF;
  UPDATE pots SET balance = balance - _amount WHERE id = _from;
  UPDATE pots SET balance = balance + _amount WHERE id = _to;
  INSERT INTO transactions(household_id, kind, pot_id, to_pot_id, label, amount, description, created_by)
    VALUES (a.household_id, 'move', _from, _to, a.name || ' → ' || b.name, _amount, nullif(trim(_desc),''), auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.confirm_allocation(_hid uuid) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc numeric; bud numeric; surplus numeric; half numeric; det jsonb;
BEGIN
  IF NOT is_member(_hid) THEN RAISE EXCEPTION 'Geen toegang'; END IF;
  SELECT coalesce(sum(amount),0) INTO inc FROM incomes WHERE household_id=_hid;
  SELECT coalesce(sum(monthly_budget),0) INTO bud FROM pots WHERE household_id=_hid;
  surplus := greatest(inc - bud, 0);
  half := round(surplus / 2, 2);
  SELECT jsonb_build_object('income', inc, 'budgeted', bud, 'surplus', surplus,
    'pots', coalesce(jsonb_agg(jsonb_build_object('name', name, 'amount', monthly_budget)) FILTER (WHERE monthly_budget > 0), '[]'::jsonb))
    INTO det FROM pots WHERE household_id=_hid;
  UPDATE pots SET balance = balance + monthly_budget WHERE household_id=_hid AND monthly_budget > 0;
  IF half > 0 THEN
    UPDATE accounts SET unassigned = unassigned + half WHERE household_id=_hid AND owner_partner IN (1,2);
  END IF;
  INSERT INTO allocations(household_id, total, details, created_by) VALUES (_hid, bud + surplus, det, auth.uid());
  INSERT INTO transactions(household_id, kind, label, amount, description, created_by)
    VALUES (_hid, 'allocation', 'Maandafsluiting', greatest(bud + surplus, 0.01), 'Potjes aangevuld en spaaroverschot verdeeld', auth.uid());
  RETURN bud + surplus;
END $$;

CREATE OR REPLACE FUNCTION public.load_demo(_hid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; v uuid; p1 uuid; p2 uuid;
BEGIN
  IF NOT is_member(_hid) THEN RAISE EXCEPTION 'Geen toegang'; END IF;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Gezamenlijke Spaarrekening',150) RETURNING id INTO g;
  INSERT INTO accounts(household_id,name,unassigned) VALUES (_hid,'Spaarrekening Vaste Lasten',0) RETURNING id INTO v;
  INSERT INTO accounts(household_id,name,owner_partner,unassigned) VALUES (_hid,'Persoonlijke Spaarrekening Partner 1',1,3200) RETURNING id INTO p1;
  INSERT INTO accounts(household_id,name,owner_partner,unassigned) VALUES (_hid,'Persoonlijke Spaarrekening Partner 2',2,4100) RETURNING id INTO p2;
  INSERT INTO pots(household_id,account_id,name,icon,color,balance,monthly_budget) VALUES
    (_hid,g,'Dieren','🐾','amber',340,200),
    (_hid,g,'Activiteiten','🎟️','sky',120,100),
    (_hid,g,'Kapper','✂️','rose',85,70),
    (_hid,g,'Boodschappen','🛒','emerald',410,600),
    (_hid,v,'Energie & water','💡','violet',180,180),
    (_hid,v,'Verzekeringen','🛡️','slate',650,650);
  INSERT INTO incomes(household_id,name,amount) VALUES (_hid,'Loon Partner 1',1700),(_hid,'Loon Partner 2',1600),(_hid,'Extra inkomsten',200);
END $$;

REVOKE EXECUTE ON FUNCTION public.create_household(text,text,text), public.join_household(text), public.record_expense(uuid,numeric,text,date), public.move_money(uuid,uuid,numeric,text), public.confirm_allocation(uuid), public.load_demo(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_household(text,text,text), public.join_household(text), public.record_expense(uuid,numeric,text,date), public.move_money(uuid,uuid,numeric,text), public.confirm_allocation(uuid), public.load_demo(uuid) TO authenticated;

-- Realtime doorbell per household
CREATE OR REPLACE FUNCTION public.ring_household() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE hid uuid;
BEGIN
  IF TG_TABLE_NAME = 'households' THEN hid := coalesce(NEW.id, OLD.id);
  ELSE hid := coalesce(NEW.household_id, OLD.household_id); END IF;
  PERFORM realtime.send('{}'::jsonb, 'changed', 'household:' || hid::text, true);
  RETURN NULL;
END $$;
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.households FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.household_members FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.pots FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.incomes FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.ring_household();
CREATE TRIGGER ring AFTER INSERT OR UPDATE OR DELETE ON public.allocations FOR EACH ROW EXECUTE FUNCTION public.ring_household();

CREATE POLICY "Leden luisteren naar huishouden" ON realtime.messages FOR SELECT TO authenticated
USING (
  realtime.topic() LIKE 'household:%'
  AND public.is_member(substr(realtime.topic(), 11)::uuid)
);
