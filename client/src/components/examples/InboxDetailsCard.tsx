import InboxDetailsCard from '../InboxDetailsCard';

export default function InboxDetailsCardExample() {
  const mockInbox = {
    id: 'inbox_1234567890abcdef',
    email: 'test-inbox@agentmail.app',
    domain: 'agentmail.app',
    createdAt: new Date().toISOString(),
  };

  return <InboxDetailsCard inbox={mockInbox} />;
}
