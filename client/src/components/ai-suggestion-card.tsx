import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Brain, Check, Edit3, X, ChevronDown, ChevronUp } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export interface AISuggestion {
  field: string;
  label: string;
  value: string;
  confidence: number;
  evidence: string[];
  alternatives?: string[];
}

interface AISuggestionCardProps {
  suggestion: AISuggestion;
  onApply: (value: string) => void;
  onEdit: (value: string) => void;
  onSkip: () => void;
  className?: string;
}

export function AISuggestionCard({
  suggestion,
  onApply,
  onEdit,
  onSkip,
  className = ''
}: AISuggestionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(suggestion.value);
  const [showEvidence, setShowEvidence] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'bg-green-100 text-green-700 border-green-200';
    if (confidence >= 60) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    return 'bg-orange-100 text-orange-700 border-orange-200';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 80) return 'High Confidence';
    if (confidence >= 60) return 'Medium Confidence';
    return 'Low Confidence';
  };

  const handleApply = () => {
    onApply(suggestion.value);
  };

  const handleEdit = () => {
    if (isEditing) {
      onEdit(editValue);
      setIsEditing(false);
    } else {
      setIsEditing(true);
    }
  };

  const handleCancel = () => {
    setEditValue(suggestion.value);
    setIsEditing(false);
  };

  const handleAlternativeSelect = (alternative: string) => {
    setEditValue(alternative);
    setShowAlternatives(false);
  };

  return (
    <Card className={`border-l-4 border-l-purple-500 bg-purple-50/50 shadow-sm hover:shadow-md transition-all ${className}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-purple-600" />
            <h3 className="font-medium text-gray-900">{suggestion.label}</h3>
          </div>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Badge 
                  variant="outline" 
                  className={`${getConfidenceColor(suggestion.confidence)} text-xs`}
                >
                  {suggestion.confidence}%
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p>{getConfidenceLabel(suggestion.confidence)}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Suggestion Value */}
        <div className="mb-4">
          {isEditing ? (
            <Textarea
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="min-h-20 border-2 border-purple-200 focus:border-purple-500"
              autoFocus
            />
          ) : (
            <div className="bg-white rounded-lg p-3 border border-gray-200">
              <p className="text-gray-900 leading-relaxed">
                {suggestion.value}
              </p>
            </div>
          )}
        </div>

        {/* Evidence Section - Collapsible */}
        {suggestion.evidence.length > 0 && (
          <div className="mb-4">
            <button
              onClick={() => setShowEvidence(!showEvidence)}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800"
            >
              {showEvidence ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              Evidence from transcript ({suggestion.evidence.length} quotes)
            </button>
            
            {showEvidence && (
              <div className="mt-2 space-y-2">
                {suggestion.evidence.map((quote, index) => (
                  <div key={index} className="bg-gray-50 rounded p-2 border-l-2 border-gray-300">
                    <p className="text-sm text-gray-700 italic">"{quote}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Alternatives Section */}
        {suggestion.alternatives && suggestion.alternatives.length > 0 && (
          <div className="mb-4">
            <button
              onClick={() => setShowAlternatives(!showAlternatives)}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800"
            >
              {showAlternatives ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              Alternative suggestions ({suggestion.alternatives.length})
            </button>
            
            {showAlternatives && (
              <div className="mt-2 space-y-1">
                {suggestion.alternatives.map((alt, index) => (
                  <button
                    key={index}
                    onClick={() => handleAlternativeSelect(alt)}
                    className="block w-full text-left p-2 bg-white rounded border border-gray-200 hover:bg-gray-50 hover:border-purple-300 transition-colors"
                  >
                    <p className="text-sm text-gray-700">{alt}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {isEditing ? (
            <>
              <Button
                size="sm"
                onClick={handleEdit}
                className="bg-purple-600 hover:bg-purple-700 text-white"
                disabled={!editValue.trim()}
              >
                <Check className="h-4 w-4 mr-1" />
                Save Changes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancel}
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                onClick={handleApply}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Check className="h-4 w-4 mr-1" />
                Apply
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleEdit}
              >
                <Edit3 className="h-4 w-4 mr-1" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onSkip}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-4 w-4 mr-1" />
                Skip
              </Button>
            </>
          )}
        </div>

        {/* Mobile-friendly touch targets */}
        <style>{`
          @media (hover: none) and (pointer: coarse) {
            .touch-target {
              min-height: 44px;
              min-width: 44px;
            }
          }
        `}</style>
      </CardContent>
    </Card>
  );
}

// Batch AI Suggestions Component for multiple cards
interface AISuggestionsGridProps {
  suggestions: AISuggestion[];
  onApply: (field: string, value: string) => void;
  onEdit: (field: string, value: string) => void;
  onSkip: (field: string) => void;
  className?: string;
}

export function AISuggestionsGrid({
  suggestions,
  onApply,
  onEdit,
  onSkip,
  className = ''
}: AISuggestionsGridProps) {
  const [appliedCount, setAppliedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);

  const handleApply = (field: string, value: string) => {
    onApply(field, value);
    setAppliedCount(prev => prev + 1);
  };

  const handleSkip = (field: string) => {
    onSkip(field);
    setSkippedCount(prev => prev + 1);
  };

  const totalProcessed = appliedCount + skippedCount;
  const progressPercentage = suggestions.length > 0 ? (totalProcessed / suggestions.length) * 100 : 0;

  return (
    <div className={className}>
      {/* Progress Header */}
      <div className="mb-6 p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold text-gray-900">
            AI Suggestions for You
          </h2>
          <Badge variant="outline" className="bg-white">
            {totalProcessed}/{suggestions.length} reviewed
          </Badge>
        </div>
        
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-gradient-to-r from-purple-500 to-blue-500 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
        
        <p className="text-sm text-gray-600 mt-2">
          Review each AI suggestion below. Apply what looks good, edit what needs changes, or skip what's not relevant.
        </p>
      </div>

      {/* Suggestions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {suggestions.map((suggestion) => (
          <AISuggestionCard
            key={suggestion.field}
            suggestion={suggestion}
            onApply={(value) => handleApply(suggestion.field, value)}
            onEdit={(value) => onEdit(suggestion.field, value)}
            onSkip={() => handleSkip(suggestion.field)}
          />
        ))}
      </div>

      {/* Summary Footer */}
      {totalProcessed > 0 && (
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-green-600">
              ✓ {appliedCount} applied
            </span>
            <span className="text-gray-500">
              ↷ {skippedCount} skipped
            </span>
            <span className="text-blue-600">
              {suggestions.length - totalProcessed} remaining
            </span>
          </div>
        </div>
      )}
    </div>
  );
}