-- Queue admin notifications atomically with first email verification. No historical backfill.
CREATE OR REPLACE FUNCTION public.notify_admins_verified_member() RETURNS trigger
LANGUAGE plpgsql SET search_path=public,pg_catalog AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM public.audit_logs WHERE entity_type='user' AND entity_id=NEW.id AND action='user.registration.verified.notified') THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(user_id,type,title,body,data)
    SELECT u.id,'user.registration.verified','Thành viên mới đã xác minh email',
      'Có thành viên đã hoàn tất xác minh email. Mở quản lý người dùng để xem thông tin.',
      jsonb_build_object('memberId',NEW.id,'memberName',NEW.display_name,'memberEmail',NEW.email,'verifiedAt',now(),'href','/admin/users/'||NEW.id::text)
    FROM public.users u WHERE u.status='active' AND u.id<>NEW.id
      AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u.id AND r.role='super_admin');
  INSERT INTO public.audit_logs(actor_id,entity_type,entity_id,action,metadata)
    VALUES(NEW.id,'user',NEW.id,'user.registration.verified.notified','{}'::jsonb);
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_admins_verified_member AFTER UPDATE OF email_verified ON public.users
FOR EACH ROW WHEN (OLD.email_verified IS DISTINCT FROM true AND NEW.email_verified=true)
EXECUTE FUNCTION public.notify_admins_verified_member();
