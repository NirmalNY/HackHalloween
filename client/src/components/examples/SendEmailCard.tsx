import SendEmailCard from '../SendEmailCard';

export default function SendEmailCardExample() {
  const handleSend = (data: { to: string; subject: string; body: string }) => {
    console.log('Send email triggered:', data);
  };

  return <SendEmailCard onSendEmail={handleSend} isSending={false} hasInbox={true} />;
}
