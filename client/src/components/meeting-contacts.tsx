import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Mail, Building, Award, AlertCircle } from "lucide-react";

interface MeetingContact {
  id: number;
  contactId: number;
  relationshipType: string;
  confidenceScore: number;
  matchMethod: string;
  verifiedByUser: boolean;
  contact: {
    id: number;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    companyName: string | null;
  };
}

interface MeetingContactsProps {
  meetingId: number;
}

export default function MeetingContacts({ meetingId }: MeetingContactsProps) {
  const { data: response, isLoading, error } = useQuery({
    queryKey: [`/api/ghl/meetings/${meetingId}/links`],
    enabled: !!meetingId,
  });

  const links: MeetingContact[] = response?.links || [];

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="h-5 w-5" />
            <span>Linked Contacts</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 text-gray-500">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-gray-600"></div>
            <span>Loading contacts...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="h-5 w-5" />
            <span>Linked Contacts</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 text-red-500">
            <AlertCircle className="h-4 w-4" />
            <span>Failed to load contacts</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getConfidenceColor = (score: number) => {
    if (score >= 90) return 'bg-green-100 text-green-800';
    if (score >= 70) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getMatchMethodLabel = (method: string) => {
    switch (method) {
      case 'email':
        return 'Email Match';
      case 'title_direct':
        return 'Name in Title';
      case 'title_calendar':
        return 'Calendar & Title';
      case 'phone':
        return 'Phone Match';
      case 'name':
        return 'Name Match';
      case 'manual':
        return 'Manual Link';
      default:
        return method;
    }
  };

  const getRelationshipIcon = (type: string) => {
    switch (type) {
      case 'participant':
        return <Users className="h-4 w-4" />;
      case 'lead':
        return <Award className="h-4 w-4" />;
      default:
        return <Users className="h-4 w-4" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5" />
            <span>Linked Contacts</span>
            <Badge variant="secondary">{links.length}</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {links.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <Users className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p className="text-sm">No contacts linked to this meeting</p>
            <p className="text-xs text-gray-400 mt-1">
              Contacts are automatically matched based on meeting titles and participant data
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {links.map((link) => {
              const contact = link.contact;
              const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown Contact';
              
              return (
                <div
                  key={link.id}
                  className="flex items-start justify-between p-4 bg-gray-50 rounded-lg border"
                >
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      {getRelationshipIcon(link.relationshipType)}
                      <h4 className="font-medium text-gray-900">{fullName}</h4>
                      {link.verifiedByUser && (
                        <Badge variant="secondary" className="text-xs">
                          Verified
                        </Badge>
                      )}
                    </div>
                    
                    <div className="space-y-1 text-sm text-gray-600">
                      {contact.email && (
                        <div className="flex items-center space-x-2">
                          <Mail className="h-3 w-3" />
                          <span>{contact.email}</span>
                        </div>
                      )}
                      {contact.companyName && (
                        <div className="flex items-center space-x-2">
                          <Building className="h-3 w-3" />
                          <span>{contact.companyName}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2 mt-2">
                      <Badge 
                        variant="secondary" 
                        className={`text-xs ${getConfidenceColor(link.confidenceScore)}`}
                      >
                        {link.confidenceScore}% confidence
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {getMatchMethodLabel(link.matchMethod)}
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="text-right text-xs text-gray-500">
                    <div className="capitalize">{link.relationshipType}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}