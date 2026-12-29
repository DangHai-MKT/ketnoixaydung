-- Extend the existing category constraint without changing stored jobs.
ALTER TABLE recruitment_jobs DROP CONSTRAINT IF EXISTS recruitment_jobs_trade_check;
ALTER TABLE recruitment_jobs ADD CONSTRAINT recruitment_jobs_trade_check
 CHECK(trade IN ('engineer','supervisor','manager','design','mep','worker','labor','other',
 'factory_worker','machine_operator','mechanical','factory_engineer','maintenance','quality','warehouse','factory_management'));
