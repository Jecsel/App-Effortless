import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import CustomerDetailsModal from "@/components/customer-details-modal";
import { useAuth } from "@/hooks/use-auth";
import { 
  Users, 
  Search, 
  Mail, 
  Phone, 
  Building2,
  Tag,
  Filter,
  Grid3X3,
  List,
  Video,
  AlertCircle,
  X
} from "lucide-react";

interface GHLCustomer {
  id: number;
  ghlContactId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  source?: string;
  tags?: string[];
  locationId: string;
  createdAt: string;
  updatedAt: string;
  meetingCount?: number;
  callTypes?: Record<string, number>;
  hasCallType?: (type: string) => boolean;
}

export default function CustomersPage() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [actualSearchQuery, setActualSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [filterMode, setFilterMode] = useState<'all' | 'with-meetings' | 'without-meetings'>('all');
  const [callTypeFilter, setCallTypeFilter] = useState<'all' | 'tradieva' | 'strategy' | 'discovery' | 'follow-up' | 'kickoff' | 'other'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<GHLCustomer | null>(null);

  // Function to execute search
  const executeSearch = () => {
    setActualSearchQuery(searchInput.trim());
  };

  // Function to clear search
  const clearSearch = () => {
    setSearchInput("");
    setActualSearchQuery("");
  };

  // Handle Enter key press in search input
  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      executeSearch();
    }
  };

  const { data: customers = [], isLoading, error, refetch, isRefetching } = useQuery<GHLCustomer[]>({
    queryKey: actualSearchQuery.trim() 
      ? ['/api/ghl/contacts', `?search=${encodeURIComponent(actualSearchQuery.trim())}`]
      : ['/api/ghl/contacts'],
    queryFn: async ({ queryKey }) => {
      const url = queryKey.join('');
      const response = await fetch(url, {
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `Failed to fetch customers (${response.status})`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorMessage;
        } catch {
          // Text wasn't JSON
        }
        
        // Create a custom error that won't trigger any side effects
        const customError = new Error(errorMessage);
        (customError as any).isRetryError = true;
        (customError as any).status = response.status;
        throw customError;
      }
      
      return response.json();
    },
    retry: false,
    enabled: !!user, // Only run query if user is authenticated
    // Keep this query isolated from auth state changes
    meta: {
      skipAuthInvalidation: true
    }
  });

  // Get customers with meeting counts
  const { data: customersWithMeetings = [], refetch: refetchMeetingCounts } = useQuery<{ contactId: number; meetingCount: number }[]>({
    queryKey: ['/api/ghl/customers/meeting-counts'],
    enabled: customers.length > 0,
  });

  // Get detailed meeting information for call type filtering
  const { data: customerMeetingDetails = [], refetch: refetchMeetingDetails } = useQuery<{ contactId: number; meetingTitle: string; meetingType: string }[]>({
    queryKey: ['/api/ghl/customers/meeting-details'],
    enabled: customers.length > 0,
  });

  // Enhance customers with meeting counts and call type information
  const enhancedCustomers = (Array.isArray(customers) ? customers : []).map(customer => {
    const meetingData = customersWithMeetings.find(m => m.contactId === customer.id);
    const customerMeetings = customerMeetingDetails.filter(m => m.contactId === customer.id);
    
    // Categorize meetings by type
    const callTypes = customerMeetings.reduce((acc, meeting) => {
      acc[meeting.meetingType] = (acc[meeting.meetingType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return {
      ...customer,
      meetingCount: meetingData?.meetingCount || 0,
      callTypes,
      hasCallType: (type: string) => callTypes[type] > 0,
    };
  });

  const filteredCustomers = enhancedCustomers.filter(customer => {
    // Search filter - use actualSearchQuery for consistency with API search
    const searchLower = actualSearchQuery.toLowerCase();
    const fullName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
    const matchesSearch = !actualSearchQuery || (
      fullName.toLowerCase().includes(searchLower) ||
      customer.email?.toLowerCase().includes(searchLower) ||
      customer.companyName?.toLowerCase().includes(searchLower) ||
      customer.phone?.includes(actualSearchQuery) ||
      customer.tags?.some(tag => tag.toLowerCase().includes(searchLower))
    );

    // Meeting filter
    const matchesFilter = 
      filterMode === 'all' || 
      (filterMode === 'with-meetings' && (customer.meetingCount || 0) > 0) ||
      (filterMode === 'without-meetings' && (customer.meetingCount || 0) === 0);

    // Call type filter
    const matchesCallType = 
      callTypeFilter === 'all' ||
      (callTypeFilter === 'tradieva' && customer.hasCallType('tradieva')) ||
      (callTypeFilter === 'strategy' && customer.hasCallType('strategy')) ||
      (callTypeFilter === 'discovery' && customer.hasCallType('discovery')) ||
      (callTypeFilter === 'follow-up' && customer.hasCallType('follow-up')) ||
      (callTypeFilter === 'kickoff' && customer.hasCallType('kickoff')) ||
      (callTypeFilter === 'other' && customer.hasCallType('other'));

    return matchesSearch && matchesFilter && matchesCallType;
  });

  // Statistics
  const stats = {
    total: enhancedCustomers.length,
    withMeetings: enhancedCustomers.filter(c => (c.meetingCount || 0) > 0).length,
    withoutMeetings: enhancedCustomers.filter(c => (c.meetingCount || 0) === 0).length,
  };

  const getInitials = (customer: GHLCustomer) => {
    const firstName = customer.firstName || '';
    const lastName = customer.lastName || '';
    return `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || '??';
  };

  const getDisplayName = (customer: GHLCustomer) => {
    const fullName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
    return fullName || customer.email || 'Unknown Contact';
  };

  const handleCustomerClick = (customer: GHLCustomer) => {
    setSelectedCustomer(customer);
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Customers</h1>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-gray-300 rounded mb-2"></div>
                <div className="h-3 bg-gray-200 rounded mb-1"></div>
                <div className="h-3 bg-gray-200 rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    // Check if it's an authentication error
    const isAuthError = (error as any).status === 401;
    
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center space-x-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Customers</h1>
        </div>
        <Card className="text-center py-12">
          <CardContent>
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
            <h3 className="text-lg font-medium mb-2">
              {isAuthError ? 'Authentication Required' : 'Failed to load customers'}
            </h3>
            <p className="text-gray-600 mb-4">
              {isAuthError 
                ? 'Your session has expired. Please log in again to continue.' 
                : (error instanceof Error ? error.message : 'Unable to fetch customer data')}
            </p>
            {isAuthError ? (
              <Button onClick={() => window.location.href = '/login'}>
                Go to Login
              </Button>
            ) : (
              <Button 
                onClick={() => {
                  // Use the refetch function directly without async/await
                  // This prevents any potential side effects on auth state
                  refetch();
                  
                  // Schedule dependent query refetches if needed
                  if (customers.length > 0) {
                    setTimeout(() => {
                      refetchMeetingCounts();
                      refetchMeetingDetails();
                    }, 100);
                  }
                }}
                disabled={isRefetching}
              >
                {isRefetching ? 'Retrying...' : 'Retry'}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Customers</h1>
            <Badge variant="secondary">
              {filteredCustomers.length} of {stats.total}
            </Badge>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              <Grid3X3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilterMode('all')}>
            <CardContent className="p-4 text-center">
              <Users className="h-8 w-8 mx-auto mb-2 text-primary" />
              <div className="text-2xl font-bold text-primary">{stats.total}</div>
              <div className="text-sm text-gray-600">Total Customers</div>
            </CardContent>
          </Card>
          
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilterMode('with-meetings')}>
            <CardContent className="p-4 text-center">
              <Video className="h-8 w-8 mx-auto mb-2 text-green-600" />
              <div className="text-2xl font-bold text-green-600">{stats.withMeetings}</div>
              <div className="text-sm text-gray-600">With Meetings</div>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilterMode('without-meetings')}>
            <CardContent className="p-4 text-center">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 text-orange-600" />
              <div className="text-2xl font-bold text-orange-600">{stats.withoutMeetings}</div>
              <div className="text-sm text-gray-600">No Meetings Yet</div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <div className="flex">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search customers by name, email, company, or tags..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={handleSearchKeyPress}
                className="pl-10 rounded-r-none border-r-0"
              />
            </div>
            <Button 
              onClick={executeSearch}
              className="rounded-l-none border-l-0"
              variant="outline"
              size="default"
              disabled={isLoading}
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
          {actualSearchQuery && (
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="secondary" className="text-sm">
                Searching for: "{actualSearchQuery}"
              </Badge>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={clearSearch}
                className="h-6 w-6 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        
        <Select value={filterMode} onValueChange={(value: any) => setFilterMode(value)}>
          <SelectTrigger className="w-full sm:w-48">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Filter customers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Customers ({stats.total})</SelectItem>
            <SelectItem value="with-meetings">
              <div className="flex items-center">
                <Video className="h-4 w-4 mr-2 text-green-600" />
                With Meetings ({stats.withMeetings})
              </div>
            </SelectItem>
            <SelectItem value="without-meetings">
              <div className="flex items-center">
                <AlertCircle className="h-4 w-4 mr-2 text-orange-600" />
                No Meetings ({stats.withoutMeetings})
              </div>
            </SelectItem>
          </SelectContent>
        </Select>

        <Select value={callTypeFilter} onValueChange={(value: any) => setCallTypeFilter(value)}>
          <SelectTrigger className="w-full sm:w-52">
            <Video className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Filter by call type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Call Types</SelectItem>
            <SelectItem value="tradieva">
              <div className="flex items-center">
                <Tag className="h-4 w-4 mr-2 text-blue-600" />
                TradieVA Sessions
              </div>
            </SelectItem>
            <SelectItem value="strategy">
              <div className="flex items-center">
                <Building2 className="h-4 w-4 mr-2 text-purple-600" />
                Strategy Sessions
              </div>
            </SelectItem>
            <SelectItem value="discovery">
              <div className="flex items-center">
                <Search className="h-4 w-4 mr-2 text-green-600" />
                Discovery Calls
              </div>
            </SelectItem>
            <SelectItem value="follow-up">
              <div className="flex items-center">
                <Phone className="h-4 w-4 mr-2 text-orange-600" />
                Follow-up Calls
              </div>
            </SelectItem>
            <SelectItem value="kickoff">
              <div className="flex items-center">
                <Video className="h-4 w-4 mr-2 text-red-600" />
                Kickoff Meetings
              </div>
            </SelectItem>
            <SelectItem value="other">
              <div className="flex items-center">
                <Filter className="h-4 w-4 mr-2 text-gray-600" />
                Other Types
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Customer Grid/List */}
      {filteredCustomers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Users className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium mb-2">No customers found</h3>
            <p className="text-gray-600">
              {actualSearchQuery ? 'Try adjusting your search criteria.' : 'No customers have been synced yet.'}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCustomers.map((customer) => (
            <Card 
              key={customer.id} 
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => handleCustomerClick(customer)}
            >
              <CardContent className="p-4">
                <div className="flex items-center space-x-3 mb-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="text-sm">
                      {getInitials(customer)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm truncate">
                      {getDisplayName(customer)}
                    </h3>
                    {customer.source && (
                      <p className="text-xs text-gray-600 truncate">
                        {customer.source}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {customer.email && (
                    <div className="flex items-center space-x-1 text-gray-600">
                      <Mail className="h-3 w-3" />
                      <span className="truncate">{customer.email}</span>
                    </div>
                  )}
                  
                  {customer.phone && (
                    <div className="flex items-center space-x-1 text-gray-600">
                      <Phone className="h-3 w-3" />
                      <span className="truncate">{customer.phone}</span>
                    </div>
                  )}
                  
                  {customer.companyName && (
                    <div className="flex items-center space-x-1 text-gray-600">
                      <Building2 className="h-3 w-3" />
                      <span className="truncate">{customer.companyName}</span>
                    </div>
                  )}
                </div>

                {/* Call Type Indicators */}
                {customer.callTypes && Object.keys(customer.callTypes).length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {customer.hasCallType('tradieva') && (
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                        <Tag className="h-3 w-3 mr-1" />
                        TradieVA ({customer.callTypes.tradieva})
                      </Badge>
                    )}
                    {customer.hasCallType('strategy') && (
                      <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                        <Building2 className="h-3 w-3 mr-1" />
                        Strategy ({customer.callTypes.strategy})
                      </Badge>
                    )}
                    {customer.hasCallType('discovery') && (
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                        <Search className="h-3 w-3 mr-1" />
                        Discovery ({customer.callTypes.discovery})
                      </Badge>
                    )}
                    {customer.hasCallType('follow-up') && (
                      <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700">
                        <Phone className="h-3 w-3 mr-1" />
                        Follow-up ({customer.callTypes['follow-up']})
                      </Badge>
                    )}
                    {customer.hasCallType('kickoff') && (
                      <Badge variant="outline" className="text-xs bg-red-50 text-red-700">
                        <Video className="h-3 w-3 mr-1" />
                        Kickoff ({customer.callTypes.kickoff})
                      </Badge>
                    )}
                    {customer.hasCallType('other') && (
                      <Badge variant="outline" className="text-xs bg-gray-50 text-gray-700">
                        <Filter className="h-3 w-3 mr-1" />
                        Other ({customer.callTypes.other})
                      </Badge>
                    )}
                  </div>
                )}

                {/* Tags and Meeting Count */}
                <div className="flex items-center justify-between mt-3">
                  <div className="flex flex-wrap gap-1">
                    {customer.tags && customer.tags.length > 0 ? (
                      <>
                        {customer.tags.slice(0, 2).map((tag, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                        {customer.tags.length > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{customer.tags.length - 2}
                          </Badge>
                        )}
                      </>
                    ) : null}
                  </div>
                  
                  {(customer.meetingCount || 0) > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      <Video className="h-3 w-3 mr-1" />
                      {customer.meetingCount} call{customer.meetingCount !== 1 ? 's' : ''}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="space-y-0">
              {filteredCustomers.map((customer, index) => (
                <div 
                  key={customer.id}
                  className={`flex items-center space-x-4 p-4 hover:bg-gray-50 cursor-pointer transition-colors ${
                    index !== filteredCustomers.length - 1 ? 'border-b' : ''
                  }`}
                  onClick={() => handleCustomerClick(customer)}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="text-sm">
                      {getInitials(customer)}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium truncate">
                        {getDisplayName(customer)}
                      </h3>
                      {customer.source && (
                        <Badge variant="outline" className="text-xs ml-2">
                          {customer.source}
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-4 mt-1 text-sm text-gray-600">
                      {customer.email && (
                        <div className="flex items-center space-x-1">
                          <Mail className="h-3 w-3" />
                          <span className="truncate">{customer.email}</span>
                        </div>
                      )}
                      
                      {customer.companyName && (
                        <div className="flex items-center space-x-1">
                          <Building2 className="h-3 w-3" />
                          <span className="truncate">{customer.companyName}</span>
                        </div>
                      )}
                      
                      {customer.phone && (
                        <div className="flex items-center space-x-1">
                          <Phone className="h-3 w-3" />
                          <span>{customer.phone}</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Call Type Indicators for List View */}
                    {customer.callTypes && Object.keys(customer.callTypes).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {customer.hasCallType('tradieva') && (
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                            <Tag className="h-3 w-3 mr-1" />
                            TradieVA ({customer.callTypes.tradieva})
                          </Badge>
                        )}
                        {customer.hasCallType('strategy') && (
                          <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                            <Building2 className="h-3 w-3 mr-1" />
                            Strategy ({customer.callTypes.strategy})
                          </Badge>
                        )}
                        {customer.hasCallType('discovery') && (
                          <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                            <Search className="h-3 w-3 mr-1" />
                            Discovery ({customer.callTypes.discovery})
                          </Badge>
                        )}
                        {customer.hasCallType('follow-up') && (
                          <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700">
                            <Phone className="h-3 w-3 mr-1" />
                            Follow-up ({customer.callTypes['follow-up']})
                          </Badge>
                        )}
                        {customer.hasCallType('kickoff') && (
                          <Badge variant="outline" className="text-xs bg-red-50 text-red-700">
                            <Video className="h-3 w-3 mr-1" />
                            Kickoff ({customer.callTypes.kickoff})
                          </Badge>
                        )}
                        {customer.hasCallType('other') && (
                          <Badge variant="outline" className="text-xs bg-gray-50 text-gray-700">
                            <Filter className="h-3 w-3 mr-1" />
                            Other ({customer.callTypes.other})
                          </Badge>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between mt-2">
                      <div className="flex flex-wrap gap-1">
                        {customer.tags && customer.tags.length > 0 && (
                          <>
                            {customer.tags.slice(0, 3).map((tag, tagIndex) => (
                              <Badge key={tagIndex} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {customer.tags.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{customer.tags.length - 3}
                              </Badge>
                            )}
                          </>
                        )}
                      </div>
                      
                      {(customer.meetingCount || 0) > 0 && (
                        <Badge variant="secondary" className="text-xs ml-2">
                          <Video className="h-3 w-3 mr-1" />
                          {customer.meetingCount} call{customer.meetingCount !== 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Customer Details Modal */}
      <CustomerDetailsModal
        customer={selectedCustomer}
        isOpen={!!selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />
    </div>
  );
}