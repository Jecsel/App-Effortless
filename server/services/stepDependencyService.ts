/**
 * Step Dependency Service
 * 
 * Manages inter-step dependencies in the shared analysis workflow.
 * When upstream steps change, this service determines which downstream
 * steps need to be invalidated and re-analyzed.
 */

export interface StepDependency {
  step: number;
  dependsOn: number[];  // Array of step numbers this step depends on
  description: string;
}

/**
 * Step dependency mapping defines the relationships between workflow steps
 */
export class StepDependencyService {
  /**
   * Define the dependency graph for the shared analysis workflow
   */
  private static readonly STEP_DEPENDENCIES: StepDependency[] = [
    {
      step: 1,
      dependsOn: [], // Personal Profile - no dependencies
      description: "Personal Profile (foundation step)"
    },
    {
      step: 2, 
      dependsOn: [1], // Business Profile depends on Personal Profile
      description: "Business Profile depends on Personal Profile context"
    },
    {
      step: 3,
      dependsOn: [1, 2], // Operational Insights depends on Personal + Business
      description: "Operational Insights depend on Personal and Business context"
    },
    {
      step: 4,
      dependsOn: [1, 2, 3], // Core Role Objectives depends on all previous
      description: "Core Role Objectives depend on Personal, Business, and Operational context"
    },
    {
      step: 5,
      dependsOn: [4], // Key Tasks DIRECTLY depends on Core Role Objectives
      description: "Key Tasks depend on Core Role Objectives"
    },
    {
      step: 6,
      dependsOn: [1, 2, 3, 4, 5], // Final Review depends on all steps
      description: "Final Review depends on all previous steps"
    }
  ];

  /**
   * Get dependencies for a specific step
   */
  static getDependencies(step: number): number[] {
    const dependency = this.STEP_DEPENDENCIES.find(dep => dep.step === step);
    return dependency?.dependsOn || [];
  }

  /**
   * Get steps that depend on a given step (downstream dependencies)
   */
  static getDependentSteps(step: number): number[] {
    return this.STEP_DEPENDENCIES
      .filter(dep => dep.dependsOn.includes(step))
      .map(dep => dep.step);
  }

  /**
   * Check if stepA depends on stepB (directly or indirectly)
   */
  static doesStepDependOn(stepA: number, stepB: number): boolean {
    const dependencies = this.getDependencies(stepA);
    
    // Direct dependency
    if (dependencies.includes(stepB)) {
      return true;
    }
    
    // Indirect dependency - check recursively
    for (const dep of dependencies) {
      if (this.doesStepDependOn(dep, stepB)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Get all steps that need invalidation when a step changes
   * (all downstream dependencies)
   */
  static getStepsToInvalidate(changedStep: number): number[] {
    const toInvalidate: Set<number> = new Set();
    
    // Get immediate dependent steps
    const immediateDependents = this.getDependentSteps(changedStep);
    
    // Recursively find all dependent steps
    const findDependents = (step: number) => {
      const dependents = this.getDependentSteps(step);
      for (const dependent of dependents) {
        if (!toInvalidate.has(dependent)) {
          toInvalidate.add(dependent);
          findDependents(dependent); // Recurse for cascading dependencies
        }
      }
    };
    
    for (const step of immediateDependents) {
      toInvalidate.add(step);
      findDependents(step);
    }
    
    return Array.from(toInvalidate).sort();
  }

  /**
   * Get step dependency information for debugging
   */
  static getDependencyInfo(): StepDependency[] {
    return [...this.STEP_DEPENDENCIES];
  }

  /**
   * Validate that a step transition is allowed based on dependencies
   */
  static isTransitionAllowed(fromStep: number, toStep: number): boolean {
    // Can always go backwards
    if (toStep < fromStep) {
      return true;
    }
    
    // Can only go forward if dependencies are satisfied
    // This would require checking completion status, but for now
    // we'll allow forward navigation and handle invalidation on arrival
    return true;
  }
}