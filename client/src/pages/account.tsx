import { useAuth } from "@/hooks/use-auth";
import { AccountAdmin } from "@/components/account-admin";

export function AccountPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Authentication Required</h2>
          <p>Please log in to access account management.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Account Management</h1>
        <p className="text-gray-600 mt-2">
          Manage all users and recordings across your entire Zoom account
        </p>
      </div>
      
      <AccountAdmin />
    </div>
  );
}