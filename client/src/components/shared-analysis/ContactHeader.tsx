import { User, Mail } from 'lucide-react';

interface ContactHeaderProps {
  fullName: string | null;
  email: string | null;
}

export function ContactHeader({ fullName, email }: ContactHeaderProps) {
  // Don't show header if neither name nor email is available
  if (!fullName && !email) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-center space-x-8">
        {fullName && (
          <div className="flex items-center space-x-2">
            <User className="w-5 h-5 text-blue-600" />
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Contact Name</p>
              <p className="text-lg font-semibold text-gray-900">{fullName}</p>
            </div>
          </div>
        )}
        
        {fullName && email && (
          <div className="h-10 w-px bg-blue-200" />
        )}
        
        {email && (
          <div className="flex items-center space-x-2">
            <Mail className="w-5 h-5 text-blue-600" />
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider">Email Address</p>
              <p className="text-lg font-semibold text-gray-900">{email}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}