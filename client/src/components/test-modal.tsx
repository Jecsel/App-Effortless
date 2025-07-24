interface TestModalProps {
  isOpen: boolean;
  meetingTitle: string;
  onClose: () => void;
}

export function TestModal({ isOpen, meetingTitle, onClose }: TestModalProps) {
  console.log('TestModal render - isOpen:', isOpen, 'meetingTitle:', meetingTitle);
  
  if (!isOpen) {
    console.log('TestModal not rendering - isOpen is false');
    return null;
  }

  console.log('TestModal rendering!');

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
        <h2 className="text-lg font-bold mb-4">Test Analysis Modal</h2>
        <p className="mb-4">Meeting: {meetingTitle}</p>
        <p className="text-sm text-gray-600 mb-4">
          This is a simple test modal to debug the rendering issue.
        </p>
        <button 
          onClick={onClose}
          className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
        >
          Close
        </button>
      </div>
    </div>
  );
}