CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "display_name" TEXT NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roles" (
  "id" SERIAL NOT NULL,
  "name" TEXT NOT NULL,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

CREATE TABLE "user_roles" (
  "user_id" TEXT NOT NULL,
  "role_id" INTEGER NOT NULL,
  CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id", "role_id"),
  CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");

CREATE TABLE "moderation_logs" (
  "id" BIGSERIAL NOT NULL,
  "target_id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "action_timestamp" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "moderation_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "moderation_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "moderation_logs_target_id_action_timestamp_idx" ON "moderation_logs"("target_id", "action_timestamp");
CREATE INDEX "moderation_logs_actor_id_idx" ON "moderation_logs"("actor_id");

INSERT INTO "roles" ("name") VALUES ('member'), ('moderator');

CREATE FUNCTION forbid_log_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'moderation_logs chỉ cho phép thêm mới';
END;
$$;
CREATE TRIGGER moderation_logs_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "moderation_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_log_change();
