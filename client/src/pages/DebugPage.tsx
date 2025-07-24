import React from 'react';
import { ProductionDebugPanel } from '@/components/ProductionDebugPanel';

export function DebugPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <ProductionDebugPanel />
    </div>
  );
}