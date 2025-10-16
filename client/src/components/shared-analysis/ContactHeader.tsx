interface ContactHeaderProps {
  fullName: string | null;
  email: string | null;
}

export function ContactHeader({ fullName, email }: ContactHeaderProps) {
  // Always show the header with contact info or placeholders
  return (
    <div 
      data-testid="contact-header"
      className="mb-6 pb-4 border-b-2 border-gray-300 bg-white p-4"
    >
      <div 
        data-testid="contact-name"
        className="text-xl font-bold text-gray-900"
      >
        {fullName || 'Contact name will appear here'}
      </div>
      <div 
        data-testid="contact-email"
        className="text-base text-gray-600 mt-1"
      >
        {email || 'Contact email will appear here'}
      </div>
    </div>
  );
}