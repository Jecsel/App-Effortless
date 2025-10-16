import { User, Mail } from 'lucide-react';

interface ContactHeaderProps {
  fullName: string | null;
  email: string | null;
}

export function ContactHeader({ fullName, email }: ContactHeaderProps) {
  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-center space-x-8">
        <div className="flex items-center space-x-2">
          <User className={`w-5 h-5 ${fullName ? 'text-blue-600' : 'text-gray-400'}`} />
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider">Contact Name</p>
            <p className={`text-lg font-semibold ${fullName ? 'text-gray-900' : 'text-gray-400 italic'}`}>
              {fullName || 'Not entered yet'}
            </p>
          </div>
        </div>
        
        <div className="h-10 w-px bg-blue-200" />
        
        <div className="flex items-center space-x-2">
          <Mail className={`w-5 h-5 ${email ? 'text-blue-600' : 'text-gray-400'}`} />
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider">Email Address</p>
            <p className={`text-lg font-semibold ${email ? 'text-gray-900' : 'text-gray-400 italic'}`}>
              {email || 'Not entered yet'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}