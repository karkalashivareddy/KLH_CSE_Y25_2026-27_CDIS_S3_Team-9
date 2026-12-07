ALTER TABLE carts ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE carts ADD COLUMN guest_key UUID UNIQUE;
ALTER TABLE carts ADD CONSTRAINT ck_cart_exactly_one_owner
    CHECK ((user_id IS NOT NULL) <> (guest_key IS NOT NULL));
