/*
  # Add unique constraint to payment_intent_id

  This migration adds the missing unique constraint on payment_intent_id
  that was referenced in the original payment fields migration but not implemented.
*/

-- Add unique constraint to payment_intent_id
DO $$
BEGIN
  -- Check if the column exists first
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'hackathon_registrations' 
    AND column_name = 'payment_intent_id'
  ) THEN
    -- Then check if the constraint doesn't exist
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE constraint_name = 'hackathon_registrations_payment_intent_id_key'
    ) THEN
      ALTER TABLE hackathon_registrations
      ADD CONSTRAINT hackathon_registrations_payment_intent_id_key UNIQUE (payment_intent_id);
    END IF;
  END IF;
END $$; 