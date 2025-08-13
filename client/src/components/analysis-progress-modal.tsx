import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useState, useEffect } from "react";

interface AnalysisProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  progress: number;
  currentStep: string;
}

const businessQuotes = [
  "The way to get started is to quit talking and begin doing. - Walt Disney",
  "Innovation distinguishes between a leader and a follower. - Steve Jobs",
  "Your most unhappy customers are your greatest source of learning. - Bill Gates",
  "It is not the strongest of the species that survive, but the most adaptable. - Charles Darwin",
  "Success is not final, failure is not fatal: it is the courage to continue that counts. - Winston Churchill",
  "The best time to plant a tree was 20 years ago. The second best time is now. - Chinese Proverb",
  "Don't be afraid to give up the good to go for the great. - John D. Rockefeller",
  "The only impossible journey is the one you never begin. - Tony Robbins",
  "In the middle of difficulty lies opportunity. - Albert Einstein",
  "A business that makes nothing but money is a poor business. - Henry Ford",
  "The customer's perception is your reality. - Kate Zabriskie",
  "Quality is not an act, it is a habit. - Aristotle",
  "The entrepreneur always searches for change, responds to it, and exploits it as an opportunity. - Peter Drucker",
  "Ideas are easy. Implementation is hard. - Guy Kawasaki",
  "Cash flow is the lifeblood of business. - Richard Branson",
  "The secret of getting ahead is getting started. - Mark Twain",
  "Without data, you're just another person with an opinion. - W. Edwards Deming",
  "A satisfied customer is the best business strategy of all. - Michael LeBoeuf",
  "The golden rule for every business is this: 'Put yourself in your customer's place.' - Orison Swett Marden",
  "Success is where preparation and opportunity meet. - Bobby Unser"
];

export function AnalysisProgressModal({ isOpen, onClose, progress, currentStep }: AnalysisProgressModalProps) {
  const [currentQuote, setCurrentQuote] = useState(businessQuotes[0]);
  const [quoteIndex, setQuoteIndex] = useState(0);

  // TEMPORARILY DISABLED - Rotate quotes every 4 seconds
  useEffect(() => {
    if (!isOpen) return;

    // const interval = setInterval(() => {
    //   setQuoteIndex((prevIndex) => {
    //     const newIndex = (prevIndex + 1) % businessQuotes.length;
    //     setCurrentQuote(businessQuotes[newIndex]);
    //     return newIndex;
    //   });
    // }, 4000);

    // return () => clearInterval(interval);
  }, [isOpen]);

  // Reset quote when modal opens
  useEffect(() => {
    if (isOpen) {
      const randomIndex = Math.floor(Math.random() * businessQuotes.length);
      setQuoteIndex(randomIndex);
      setCurrentQuote(businessQuotes[randomIndex]);
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            Analyzing Meeting
          </DialogTitle>
          <DialogDescription>
            Please wait while we analyze the meeting transcript with AI to extract key insights.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Progress Section */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">Progress</span>
              <span className="font-medium">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-gray-700 dark:text-gray-300 font-medium">
              {currentStep}
            </p>
          </div>

          {/* Quote Section */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
              Business Wisdom
            </h4>
            <blockquote className="text-sm italic text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 p-3 rounded border-l-4 border-blue-400 transition-opacity duration-500">
              {currentQuote}
            </blockquote>
          </div>

          {/* Analysis Steps */}
          <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${progress > 20 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
              <span>Preparing analysis</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${progress > 40 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
              <span>Analyzing challenges</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${progress > 60 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
              <span>Extracting insights</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${progress > 80 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
              <span>Finalizing results</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}