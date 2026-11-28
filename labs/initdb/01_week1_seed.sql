CREATE TABLE accounts (
  id          SERIAL PRIMARY KEY,
  customer_id INT NOT NULL,
  account_no  VARCHAR(20) NOT NULL UNIQUE,
  balance     NUMERIC(15,2),
  branch_id   INT NOT NULL,
  opened_at   DATE NOT NULL
);

CREATE TABLE transactions (
  id           BIGSERIAL PRIMARY KEY,
  account_id   INT NOT NULL,
  txn_type     VARCHAR(20) NOT NULL,
  amount       NUMERIC(15,2) NOT NULL,
  status       VARCHAR(20) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  reference_no VARCHAR(50),
  branch_id    INT NOT NULL
);

INSERT INTO accounts (customer_id, account_no, balance, branch_id, opened_at)
SELECT (random()*50000+1)::INT, 'ACC'||LPAD(g::TEXT,8,'0'),
       (random()*100000)::NUMERIC(15,2), (random()*50+1)::INT,
       NOW()-(random()*1000||' days')::INTERVAL
FROM generate_series(1,10000) g;

INSERT INTO transactions
  (account_id,txn_type,amount,status,created_at,reference_no,branch_id)
SELECT (random()*9999+1)::INT,
       (ARRAY['DEBIT','CREDIT','TRANSFER'])[floor(random()*3+1)],
       (random()*5000+1)::NUMERIC(15,2),
       (ARRAY['COMPLETED','COMPLETED','COMPLETED','PENDING','FAILED'])
         [floor(random()*5+1)],
       NOW()-(random()*365||' days')::INTERVAL,
       'REF'||(random()*1000000)::BIGINT::TEXT,
       (random()*50+1)::INT
FROM generate_series(1,500000);

SELECT COUNT(*) FROM transactions;
