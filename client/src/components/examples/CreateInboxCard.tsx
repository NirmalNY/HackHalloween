import CreateInboxCard from '../CreateInboxCard';

export default function CreateInboxCardExample() {
  const handleCreate = () => {
    console.log('Create inbox triggered');
  };

  return <CreateInboxCard onCreateInbox={handleCreate} isCreating={false} />;
}
