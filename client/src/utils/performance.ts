// Performance monitoring utilities

interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private timers: Map<string, number> = new Map();

  startTimer(name: string): void {
    this.timers.set(name, performance.now());
  }

  endTimer(name: string): number {
    const startTime = this.timers.get(name);
    if (!startTime) {
      console.warn(`Timer "${name}" was not started`);
      return 0;
    }

    const duration = performance.now() - startTime;
    this.timers.delete(name);
    
    this.metrics.push({
      name,
      duration,
      timestamp: Date.now()
    });

    return duration;
  }

  getMetrics(): PerformanceMetric[] {
    return this.metrics;
  }

  getAverageTime(name: string): number {
    const matching = this.metrics.filter(m => m.name === name);
    if (matching.length === 0) return 0;
    return matching.reduce((sum, m) => sum + m.duration, 0) / matching.length;
  }

  clearMetrics(): void {
    this.metrics = [];
  }

  // Log performance summary
  logSummary(): void {
    const summary = this.metrics.reduce((acc, metric) => {
      if (!acc[metric.name]) {
        acc[metric.name] = { count: 0, total: 0, min: Infinity, max: 0 };
      }
      acc[metric.name].count++;
      acc[metric.name].total += metric.duration;
      acc[metric.name].min = Math.min(acc[metric.name].min, metric.duration);
      acc[metric.name].max = Math.max(acc[metric.name].max, metric.duration);
      return acc;
    }, {} as Record<string, { count: number; total: number; min: number; max: number }>);

    console.group('Performance Summary');
    Object.entries(summary).forEach(([name, stats]) => {
      console.log(`${name}:`, {
        count: stats.count,
        average: `${(stats.total / stats.count).toFixed(2)}ms`,
        min: `${stats.min.toFixed(2)}ms`,
        max: `${stats.max.toFixed(2)}ms`,
        total: `${stats.total.toFixed(2)}ms`
      });
    });
    console.groupEnd();
  }
}

export const performanceMonitor = new PerformanceMonitor();

import { useEffect } from 'react';

// React hook for performance monitoring
export function usePerformanceTimer(name: string, dependencies: any[] = []) {
  useEffect(() => {
    performanceMonitor.startTimer(name);
    return () => {
      const duration = performanceMonitor.endTimer(name);
      if (duration > 100) { // Log slow operations
        console.warn(`Slow operation "${name}": ${duration.toFixed(2)}ms`);
      }
    };
  }, dependencies);
}

// Debounce utility for search/filter operations
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Throttle utility for scroll/resize handlers
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}