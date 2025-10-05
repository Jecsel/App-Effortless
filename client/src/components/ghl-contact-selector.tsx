import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { 
  Command, 
  CommandInput, 
  CommandList, 
  CommandEmpty, 
  CommandGroup, 
  CommandItem 
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { 
  Users, 
  Check, 
  X, 
  Edit2, 
  UserCheck, 
  AlertCircle,
  ChevronDown,
  Building,
  Mail,
  Phone,
  Link,
  Unlink
} from 'lucide-react';

interface GhlContact {
  id: number;
  ghlContactId: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
}

interface MeetingContact {
  meetingId: number;
  ghlContactId: number | null;
  contact: GhlContact | null;
}

interface GhlContactSelectorProps {
  meetingId: number;
  currentContactId?: number | null;
  onContactUpdated?: () => void;
}

export default function GhlContactSelector({ meetingId, currentContactId, onContactUpdated }: GhlContactSelectorProps) {
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const { toast } = useToast();
  
  // Fetch current meeting's GHL contact
  const { data: meetingContact, isLoading: loadingMeetingContact } = useQuery<MeetingContact>({
    queryKey: [`/api/ghl/meetings/${meetingId}/contact`],
    enabled: !!meetingId,
  });
  
  // Fetch all GHL contacts for dropdown
  const { data: allContacts, isLoading: loadingContacts } = useQuery<GhlContact[]>({
    queryKey: ['/api/ghl/contacts', searchValue],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchValue) params.append('search', searchValue);
      params.append('limit', '50');
      const response = await fetch(`/api/ghl/contacts?${params}`, {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch contacts');
      return response.json();
    },
    enabled: isEditing,
  });
  
  // Update meeting's GHL contact
  const updateContactMutation = useMutation({
    mutationFn: async (ghlContactId: number) => {
      return apiRequest(`/api/ghl/meetings/${meetingId}/contact`, {
        method: 'PUT',
        data: { ghlContactId, verifiedByUser: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/ghl/meetings/${meetingId}/contact`] });
      queryClient.invalidateQueries({ queryKey: ['/api/meetings'] });
      toast({
        title: 'Contact Updated',
        description: 'The GHL contact link has been successfully updated.',
      });
      setIsEditing(false);
      setOpen(false);
      onContactUpdated?.();
    },
    onError: (error) => {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update contact link',
      });
    },
  });
  
  // Remove meeting's GHL contact
  const removeContactMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/ghl/meetings/${meetingId}/contact`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/ghl/meetings/${meetingId}/contact`] });
      queryClient.invalidateQueries({ queryKey: ['/api/meetings'] });
      toast({
        title: 'Contact Removed',
        description: 'The GHL contact link has been removed.',
      });
      setIsEditing(false);
      onContactUpdated?.();
    },
    onError: (error) => {
      toast({
        variant: 'destructive',
        title: 'Removal Failed',
        description: error instanceof Error ? error.message : 'Failed to remove contact link',
      });
    },
  });
  
  const contact = meetingContact?.contact;
  const hasContact = !!contact;
  
  const formatContactName = (contact: GhlContact | null | undefined) => {
    if (!contact) return 'No contact linked';
    const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();
    return name || contact.email || 'Unknown Contact';
  };
  
  if (loadingMeetingContact) {
    return (
      <Card>
        <CardContent className="py-4">
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5" />
            <span>GHL Contact</span>
          </div>
          {hasContact && !isEditing && (
            <Badge 
              variant="outline" 
              className="text-xs bg-green-50 text-green-700 border-green-200"
              data-testid="badge-contact-linked"
            >
              <Link className="h-3 w-3 mr-1" />
              Linked
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isEditing ? (
          <>
            {hasContact ? (
              <div className="space-y-3">
                <div className="p-3 border rounded-lg bg-green-50">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="font-medium text-lg" data-testid="text-contact-name">
                        {formatContactName(contact)}
                      </div>
                      {contact?.email && (
                        <div className="flex items-center text-sm text-gray-600">
                          <Mail className="h-3 w-3 mr-1" />
                          <span data-testid="text-contact-email">{contact.email}</span>
                        </div>
                      )}
                      {contact?.phone && (
                        <div className="flex items-center text-sm text-gray-600">
                          <Phone className="h-3 w-3 mr-1" />
                          <span data-testid="text-contact-phone">{contact.phone}</span>
                        </div>
                      )}
                      {contact?.companyName && (
                        <div className="flex items-center text-sm text-gray-600">
                          <Building className="h-3 w-3 mr-1" />
                          <span data-testid="text-contact-company">{contact.companyName}</span>
                        </div>
                      )}
                    </div>
                    <Badge className="bg-green-100 text-green-800">
                      <UserCheck className="h-3 w-3 mr-1" />
                      Matched
                    </Badge>
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(true)}
                    className="flex items-center space-x-1"
                    data-testid="button-edit-contact"
                  >
                    <Edit2 className="h-4 w-4" />
                    <span>Change Contact</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removeContactMutation.mutate()}
                    disabled={removeContactMutation.isPending}
                    className="flex items-center space-x-1 text-red-600 hover:text-red-700"
                    data-testid="button-remove-contact"
                  >
                    <Unlink className="h-4 w-4" />
                    <span>Remove Link</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 border border-dashed rounded-lg bg-gray-50">
                  <div className="flex items-center space-x-2 text-gray-500">
                    <AlertCircle className="h-5 w-5" />
                    <span>No GHL contact linked to this meeting</span>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="w-full"
                  data-testid="button-link-contact"
                >
                  <Link className="h-4 w-4 mr-2" />
                  Link GHL Contact
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between"
                  data-testid="button-select-contact"
                >
                  <span className="truncate">
                    {searchValue || 'Search and select a contact...'}
                  </span>
                  <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0">
                <Command>
                  <CommandInput 
                    placeholder="Search contacts by name, email, or company..." 
                    value={searchValue}
                    onValueChange={setSearchValue}
                    data-testid="input-search-contacts"
                  />
                  <CommandList>
                    {loadingContacts ? (
                      <CommandEmpty>Loading contacts...</CommandEmpty>
                    ) : !allContacts || allContacts.length === 0 ? (
                      <CommandEmpty>No contacts found.</CommandEmpty>
                    ) : (
                      <CommandGroup>
                        {allContacts.map((contact) => (
                          <CommandItem
                            key={contact.id}
                            value={`${contact.id}`}
                            onSelect={() => {
                              updateContactMutation.mutate(contact.id);
                              setOpen(false);
                            }}
                            data-testid={`item-contact-${contact.id}`}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${
                                contact.id === meetingContact?.ghlContactId 
                                  ? 'opacity-100' 
                                  : 'opacity-0'
                              }`}
                            />
                            <div className="flex-1">
                              <div className="font-medium">
                                {formatContactName(contact)}
                              </div>
                              {contact.email && (
                                <div className="text-xs text-gray-500">{contact.email}</div>
                              )}
                              {contact.companyName && (
                                <div className="text-xs text-gray-500">{contact.companyName}</div>
                              )}
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsEditing(false);
                  setSearchValue('');
                }}
                className="flex-1"
                data-testid="button-cancel-edit"
              >
                <X className="h-4 w-4 mr-1" />
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}