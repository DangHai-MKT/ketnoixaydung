import 'server-only';
import {createHash} from 'node:crypto';
import {and,eq,gte,sql} from 'drizzle-orm';
import {db} from '../db/client';
import {auditLogs} from '../db/schema';
import {AccessError} from '../lib/auth/permissions';
import {getEmailDelivery} from '../lib/settings/email';
import {sendResendNotification} from '../lib/notifications/email-templates';
import {contactEmail,contactInput,contactTopics} from '../lib/site/contact';

const digest = (text:string)=>createHash('sha256').update(text).digest('hex');
const contactEvents = and(eq(auditLogs.entityType,'site_contact'),eq(auditLogs.action,'site_contact.email'));

export async function submitContact(value:unknown,transport=fetch) {
  const input = contactInput(value);
  if (input.website) return {ok:true};
  const delivery = await getEmailDelivery();
  if (!delivery) throw new AccessError(503,'Form liên hệ tạm chưa gửi được. Vui lòng gửi email trực tiếp hoặc liên hệ qua Zalo.');
  const {requestId,website:_website,...content} = input;
  const hash = digest(JSON.stringify(content));
  const senderHash = digest(input.email.toLowerCase());
  const payload = {from:delivery.from,to:[contactEmail],reply_to:input.email,
    subject:'Liên hệ website · '+contactTopics[input.topic],
    text:[`Mã yêu cầu: ${requestId}`,`Họ tên: ${input.name}`,`Email phản hồi: ${input.email}`,
      `Điện thoại: ${input.phone || 'Không cung cấp'}`,`Chủ đề: ${contactTopics[input.topic]}`,'',input.message].join('\n'),
  };
  const accepted = await db.transaction(async tx=>{
    // Serialize the small public mailbox budget across all application instances.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(671280425)`);
    const [prior] = await tx.select().from(auditLogs).where(and(contactEvents,eq(auditLogs.requestId,requestId))).limit(1);
    if (prior && prior.metadata.hash !== hash) throw new AccessError(409,'Nội dung đã thay đổi. Hãy gửi lại bằng một yêu cầu mới.');
    if (prior?.metadata.status === 'accepted') return true;
    const [usage] = await tx.select({total:sql<number>`count(*)::int`,sender:sql<number>`count(*) FILTER (WHERE ${auditLogs.metadata}->>'senderHash'=${senderHash})::int`})
      .from(auditLogs).where(and(contactEvents,gte(auditLogs.createdAt,new Date(Date.now()-3600000))));
    if (!prior && (usage.total >= 50 || usage.sender >= 3)) {
      throw new AccessError(429,'Đã đạt giới hạn gửi liên hệ trong một giờ. Bạn có thể gọi hotline hoặc nhắn Zalo.');
    }
    if (prior && Number(prior.metadata.attempts) >= 3) throw new AccessError(429,'Yêu cầu này đã thử gửi nhiều lần. Vui lòng liên hệ qua email hoặc Zalo.');
    const result = await sendResendNotification(delivery.apiKey,payload,'site-contact/'+requestId,transport);
    const metadata = {hash,senderHash,status:result.status,attempts:Number(prior?.metadata.attempts ?? 0)+1};
    if (prior) await tx.update(auditLogs).set({metadata}).where(eq(auditLogs.id,prior.id));
    else await tx.insert(auditLogs).values({entityType:'site_contact',action:'site_contact.email',requestId,metadata});
    return result.status === 'accepted';
  });
  if (!accepted) throw new AccessError(503,'Chưa gửi được yêu cầu. Vui lòng thử lại hoặc gửi email trực tiếp đến '+contactEmail+'.');
  return {ok:true};
}
