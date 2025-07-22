import { useState, useEffect } from "react";
import { X, AlertCircle } from "lucide-react";

interface ErrorToastProps {
  message: string;
  onDismiss: () => void;
  autoHide?: boolean;
}

export default function ErrorToast({ message, onDismiss, autoHide = true }: ErrorToastProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (autoHide) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(onDismiss, 300); // Allow fade out animation
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [autoHide, onDismiss]);

  if (!isVisible) return null;

  return (
    <div className="fixed top-4 right-4 bg-error text-white px-6 py-4 rounded-lg shadow-material-2 z-50 max-w-md">
      <div className="flex items-center">
        <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
        <div className="flex-1">
          <p className="font-medium">Error</p>
          <p className="text-sm opacity-90">{message}</p>
        </div>
        <button 
          onClick={onDismiss}
          className="ml-4 hover:opacity-75 transition-opacity"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
