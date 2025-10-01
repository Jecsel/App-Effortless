import { db } from '../db';
import { analysisPrompts } from '../../shared/schema';
import { sql } from 'drizzle-orm';

const defaultPrompts = [
  // General Analysis Prompts
  {
    promptKey: 'general_analysis',
    category: 'general',
    fieldName: 'General Analysis Instructions',
    description: 'Base instructions for all AI analysis tasks',
    promptTemplate: `You are analyzing a business conversation transcript. 
Extract relevant information with confidence levels based on the clarity and specificity of mentions in the transcript.
Provide evidence quotes when information is found.
Mark fields as null when no relevant information is discussed.`,
    variables: { transcriptText: 'string', meetingTitle: 'string', participants: 'array' },
    examples: null,
    isActive: true,
    version: 1
  },

  // Step 1 - Personal Profile Fields
  {
    promptKey: 'fullName',
    category: 'step1',
    fieldName: 'Full Name',
    description: 'Extract the person\'s full name',
    promptTemplate: `From the transcript, identify the person's full name.
Look for:
- Self-introductions: "I'm..." or "My name is..."
- References by others
- Email signatures or business cards mentioned
Return the full name or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: 'John Smith, Jane Doe',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'email',
    category: 'step1',
    fieldName: 'Email',
    description: 'Extract email address',
    promptTemplate: `From the transcript, identify any email addresses mentioned.
Look for:
- Direct mentions of email
- Contact information exchanges
- Business card details
Return the email address or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: 'john@example.com',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'mobile',
    category: 'step1',
    fieldName: 'Mobile',
    description: 'Extract mobile phone number',
    promptTemplate: `From the transcript, identify the person's mobile phone number.
Look for:
- Direct mentions of phone numbers
- "You can reach me at..."
- Contact information exchanges
Return the phone number or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: '+1 555-123-4567',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'birthday',
    category: 'step1',
    fieldName: 'Birthday',
    description: 'Extract birthday or age information',
    promptTemplate: `From the transcript, identify any mentions of birthday or age.
Look for:
- Direct mentions of birthdate
- Age references
- Zodiac signs or birth months
Return the birthday or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: '1985-05-15, May 15th',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'passions',
    category: 'step1',
    fieldName: 'Passions',
    description: 'Identify personal passions and interests',
    promptTemplate: `From the transcript, identify the person's passions and interests.
Look for mentions of:
- Hobbies and activities they love
- Things they get excited about
- Personal interests outside of work
- What drives or motivates them
Return a description of their passions or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: 'Passionate about sustainable living, loves hiking and outdoor photography',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'personality',
    category: 'step1',
    fieldName: 'Personality',
    description: 'Analyze personality traits',
    promptTemplate: `From the transcript, analyze the person's personality traits.
Consider:
- How they describe themselves
- Their communication style
- Values and beliefs they express
- Behavioral patterns in conversation
Provide a brief personality description.`,
    variables: { transcriptText: 'string' },
    examples: 'Outgoing and entrepreneurial, detail-oriented problem solver',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'techComfortLevel',
    category: 'step1',
    fieldName: 'Tech Comfort Level',
    description: 'Assess technology comfort and expertise',
    promptTemplate: `From the transcript, assess the person's comfort level with technology.
Look for:
- Mentions of technical skills
- Software or tools they use
- How they talk about technology
- Technical challenges or successes
Return one of: beginner, intermediate, advanced, expert`,
    variables: { transcriptText: 'string' },
    examples: 'intermediate, advanced',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'freeTimeActivities',
    category: 'step1',
    fieldName: 'Free Time Activities',
    description: 'Extract leisure activities and hobbies',
    promptTemplate: `From the transcript, identify what the person does in their free time.
Look for mentions of:
- Weekend activities
- Hobbies
- Sports or fitness activities
- Social activities
- Entertainment preferences
Return a description of their free time activities.`,
    variables: { transcriptText: 'string' },
    examples: 'Enjoys golf on weekends, reading business books, family time',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'currentReading',
    category: 'step1',
    fieldName: 'Current Reading',
    description: 'Identify books or materials they are reading',
    promptTemplate: `From the transcript, identify any books, articles, or materials they mention reading.
Look for:
- Book titles or authors mentioned
- "I'm currently reading..."
- References to articles or publications
- Learning resources they follow
Return what they're currently reading or null if not mentioned.`,
    variables: { transcriptText: 'string' },
    examples: 'Atomic Habits by James Clear, Harvard Business Review articles',
    isActive: true,
    version: 1
  },
  
  // Step 2 - Business Overview Fields
  {
    promptKey: 'business_overview',
    category: 'step2',
    fieldName: 'Business Overview',
    description: 'Extract comprehensive business information',
    promptTemplate: `From the transcript, extract a comprehensive overview of the business.
Include:
- What the business does
- Main products or services
- Target market
- Business model
- Any unique aspects mentioned
Provide a detailed paragraph summarizing the business.`,
    variables: { transcriptText: 'string' },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'primary_clients',
    category: 'step2',
    fieldName: 'Primary Client Types',
    description: 'Identify main customer segments',
    promptTemplate: `Extract the types of clients or customers the business serves.
Look for mentions of:
- Customer demographics
- Industry sectors served
- B2B vs B2C
- Geographic markets
Return an array of client types.`,
    variables: { transcriptText: 'string' },
    examples: '["Residential homeowners", "Commercial properties", "Government contracts"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'company_values',
    category: 'step2',
    fieldName: 'Company Values',
    description: 'Extract core company values and principles',
    promptTemplate: `Identify the company's core values and principles from the conversation.
Look for mentions of:
- What they stand for
- Their mission or vision
- Quality standards
- Customer service philosophy
Return an array of values.`,
    variables: { transcriptText: 'string' },
    examples: '["Quality workmanship", "Customer satisfaction", "Sustainability"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'software_tools',
    category: 'step2',
    fieldName: 'Software Tools Used',
    description: 'Identify software and tools mentioned',
    promptTemplate: `Extract all software, tools, and systems mentioned in the conversation.
Include:
- CRM systems
- Accounting software
- Project management tools
- Communication platforms
- Industry-specific software
Return an array of tools.`,
    variables: { transcriptText: 'string' },
    examples: '["QuickBooks", "Xero", "Slack", "Microsoft Teams"]',
    isActive: true,
    version: 1
  },

  // Step 3 - Operational Fields
  {
    promptKey: 'current_challenges',
    category: 'step3',
    fieldName: 'Current Challenges',
    description: 'Identify business challenges and pain points',
    promptTemplate: `Extract the main challenges and pain points the business is facing.
Look for:
- Problems they're trying to solve
- Bottlenecks in operations
- Resource constraints
- Market challenges
- Growth obstacles
Provide a detailed description of challenges.`,
    variables: { transcriptText: 'string' },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'goals_12_months',
    category: 'step3',
    fieldName: '12-Month Goals',
    description: 'Extract business goals for the next year',
    promptTemplate: `Identify the business goals for the next 12 months.
Look for mentions of:
- Revenue targets
- Expansion plans
- New services or products
- Operational improvements
- Team growth
Provide specific, measurable goals where possible.`,
    variables: { transcriptText: 'string' },
    examples: 'Increase revenue by 30%, Hire 5 new team members, Launch new product line',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'time_allocation',
    category: 'step3',
    fieldName: 'Time Allocation',
    description: 'Analyze how time is spent across business activities',
    promptTemplate: `Extract information about how time is allocated across different business activities.
Categories:
- Admin Work: Administrative tasks, paperwork, emails
- Client Work: Direct client service, project delivery
- Business Development: Sales, marketing, networking
- Other: Any other activities mentioned
Return percentages that add up to 100%.`,
    variables: { transcriptText: 'string' },
    examples: '{"adminWork": 30, "clientWork": 40, "businessDevelopment": 20, "other": 10}',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'team_structure',
    category: 'step3',
    fieldName: 'Team Structure',
    description: 'Extract information about team and organizational structure',
    promptTemplate: `Identify the team structure and organization.
Extract:
- Total number of employees
- Key roles and departments
- Reporting structure if mentioned
- Any contractors or external resources
Return structured team information.`,
    variables: { transcriptText: 'string' },
    examples: '{"totalEmployees": 15, "roles": ["CEO", "Operations Manager", "5 Technicians", "2 Admin Staff"]}',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'busy_impact',
    category: 'step3',
    fieldName: 'Busy Impact',
    description: 'Analyze how being busy affects business operations',
    promptTemplate: `Analyze how being busy impacts business operations from the transcript.
Look for mentions of:
- Quote response times and delays
- Job update frequency and communication
- Customer communication challenges
- Impact on service quality
- Lost opportunities due to being too busy
- Stress points related to workload

Return structured impact analysis in the following format:
{
  "quoteResponseTimes": {
    "current": "Current response time (e.g., '24 hours', '2-3 days')",
    "desired": "Desired response time mentioned",
    "impactLevel": "low|medium|high"
  },
  "jobUpdateFrequency": {
    "current": "Current update frequency",
    "desired": "Desired frequency",
    "communicationMethod": "Method used (email, phone, etc.)"
  },
  "customerCommunication": {
    "current": "Current state of customer communication",
    "challenges": ["Challenge 1", "Challenge 2"],
    "preferredMethods": ["Method 1", "Method 2"]
  }
}`,
    variables: { transcriptText: 'string' },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'current_tools',
    category: 'step3',
    fieldName: 'Current Tools',
    description: 'Extract software and systems currently in use',
    promptTemplate: `Identify all software tools, systems, and technologies the business currently uses.
Look for mentions of:
- Software names (QuickBooks, Xero, etc.)
- "We use..." or "Our system..."
- CRM systems and databases
- Project management tools
- Communication platforms
- Industry-specific software
- Manual processes (pen/paper, spreadsheets)
Return an array of tools with categories if possible.`,
    variables: { transcriptText: 'string' },
    examples: '["QuickBooks for accounting", "Excel for quotes", "Email for communication", "Paper forms for job tracking"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'process_improvements',
    category: 'step3',
    fieldName: 'Process Improvements',
    description: 'Identify areas that need process improvement',
    promptTemplate: `Extract areas where business processes need improvement.
Look for:
- "Need to improve..." or "Should be better..."
- Manual processes that could be automated
- Inefficient workflows mentioned
- Repetitive tasks causing frustration
- Time-consuming activities
- Error-prone processes
- Customer complaints about processes
Return an array of improvement opportunities.`,
    variables: { transcriptText: 'string' },
    examples: '["Automate quote generation", "Streamline invoicing process", "Improve job scheduling", "Better communication with clients"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'efficiency_metrics',
    category: 'step3',
    fieldName: 'Efficiency Metrics',
    description: 'Extract KPIs and metrics they track or should track',
    promptTemplate: `Identify efficiency metrics and KPIs mentioned or implied.
Look for:
- Metrics they currently track
- "We measure..." or "We track..."
- Performance indicators mentioned
- Metrics they wish they could track
- Industry standard metrics relevant to their business
Common metrics: response times, completion rates, customer satisfaction, revenue per job, utilization rates
Return an array of metrics.`,
    variables: { transcriptText: 'string' },
    examples: '["Quote-to-job conversion rate", "Average job completion time", "Customer satisfaction score", "Revenue per employee", "First-time fix rate"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'workflow_optimization',
    category: 'step3',
    fieldName: 'Workflow Optimization',
    description: 'Identify workflow areas that could be streamlined',
    promptTemplate: `Extract workflow areas that need optimization or streamlining.
Look for:
- "Takes too long..." or "Too many steps..."
- Back-and-forth communication issues
- Approval bottlenecks
- Handoff problems between team members
- Scheduling inefficiencies
- Quoting process issues
- Job tracking challenges
Return an array of optimization opportunities.`,
    variables: { transcriptText: 'string' },
    examples: '["Reduce quote approval steps", "Automate job assignment", "Streamline material ordering", "Simplify customer approval process"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'technology_gaps',
    category: 'step3',
    fieldName: 'Technology Gaps',
    description: 'Identify missing technological capabilities',
    promptTemplate: `Extract technology gaps and missing capabilities.
Look for:
- "Don't have..." or "Wish we had..."
- "Manually doing..." (indicates missing automation)
- "Can't track..." or "Can't see..."
- Features competitors have that they don't
- Integration issues between systems
- Mobile access limitations
- Real-time visibility gaps
Return an array of technology gaps.`,
    variables: { transcriptText: 'string' },
    examples: '["No mobile access for field teams", "Lack of real-time job tracking", "No automated scheduling", "Missing customer portal", "No integration between systems"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'resource_constraints',
    category: 'step3',
    fieldName: 'Resource Constraints',
    description: 'Identify resource limitations affecting the business',
    promptTemplate: `Extract resource constraints and limitations.
Look for:
- "Not enough..." or "Limited by..."
- Staff shortages or skill gaps
- Budget constraints
- Time limitations
- Equipment or tool limitations
- Training needs
- Capacity constraints
- Cash flow issues
Return an array of constraints.`,
    variables: { transcriptText: 'string' },
    examples: '["Not enough skilled technicians", "Limited marketing budget", "No time for training", "Cash flow constraints", "Need more vehicles"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'performance_bottlenecks',
    category: 'step3',
    fieldName: 'Performance Bottlenecks',
    description: 'Identify what slows down business operations',
    promptTemplate: `Extract performance bottlenecks that slow down operations.
Look for:
- "Waiting for..." or "Delayed by..."
- "Stuck on..." or "Bottleneck at..."
- Approval delays
- Communication lags
- System slowdowns
- Capacity issues
- Dependencies causing delays
- Where work piles up
Return an array of bottlenecks.`,
    variables: { transcriptText: 'string' },
    examples: '["Quote approval delays", "Waiting for parts availability", "Communication delays with customers", "Invoice processing backlog", "Scheduling conflicts"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'communication_gaps',
    category: 'step3',
    fieldName: 'Communication Gaps',
    description: 'Identify communication challenges and gaps',
    promptTemplate: `Extract communication gaps and challenges.
Look for:
- Internal communication issues
- Customer communication problems
- "Lost in communication..." or "Miscommunication..."
- Information silos
- Lack of updates or visibility
- Language barriers
- Documentation issues
- Team coordination challenges
Return an array of communication gaps.`,
    variables: { transcriptText: 'string' },
    examples: '["No centralized communication", "Customers not getting updates", "Field teams out of loop", "No documentation standards", "Language barriers with clients"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'vendor_management',
    category: 'step3',
    fieldName: 'Vendor Management',
    description: 'Extract vendor and supplier management aspects',
    promptTemplate: `Identify vendor and supplier management practices and challenges.
Look for:
- Supplier relationships mentioned
- Vendor issues or benefits
- "Our suppliers..." or "We work with..."
- Material ordering processes
- Vendor payment terms
- Supply chain challenges
- Preferred vendor lists
- Procurement processes
Return structured vendor management information.`,
    variables: { transcriptText: 'string' },
    examples: '{"suppliers": ["ABC Materials", "XYZ Tools"], "challenges": ["Late deliveries", "Price fluctuations"], "processes": ["Manual ordering", "30-day payment terms"]}',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'customer_touchpoints',
    category: 'step3',
    fieldName: 'Customer Touchpoints',
    description: 'Identify all customer interaction points',
    promptTemplate: `Extract all customer touchpoints and interaction methods.
Look for:
- How customers first contact them
- Communication channels used
- Follow-up processes
- Customer service methods
- Feedback collection points
- Payment interactions
- Service delivery touchpoints
- Post-service interactions
Return an array of touchpoints.`,
    variables: { transcriptText: 'string' },
    examples: '["Phone inquiries", "Email quotes", "On-site visits", "Text updates", "Invoice emails", "Follow-up calls", "Google reviews", "Referral requests"]',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'quality_control',
    category: 'step3',
    fieldName: 'Quality Control',
    description: 'Extract quality control processes and standards',
    promptTemplate: `Identify quality control measures and standards.
Look for:
- Quality checks mentioned
- "We ensure..." or "We verify..."
- Inspection processes
- Quality standards or certifications
- Rework or warranty issues
- Customer satisfaction measures
- Training for quality
- Quality-related challenges
Return structured quality control information.`,
    variables: { transcriptText: 'string' },
    examples: '{"processes": ["Final inspection checklist", "Supervisor review"], "standards": ["Industry certified", "ISO compliant"], "challenges": ["Inconsistent standards", "No documentation"]}',
    isActive: true,
    version: 1
  },
  {
    promptKey: 'data_management',
    category: 'step3',
    fieldName: 'Data Management',
    description: 'Extract data management practices and challenges',
    promptTemplate: `Identify how the business manages and uses data.
Look for:
- Data storage methods
- "We keep records..." or "We track..."
- Database or filing systems
- Data backup practices
- Reporting capabilities
- Data security concerns
- Analytics usage
- Information accessibility issues
Return structured data management information.`,
    variables: { transcriptText: 'string' },
    examples: '{"storage": ["Cloud-based CRM", "Paper files", "Excel spreadsheets"], "challenges": ["No centralized database", "Manual data entry", "Limited reporting"], "needs": ["Better analytics", "Real-time data"]}',
    isActive: true,
    version: 1
  },

  // Step 4 - Core Role Objectives
  {
    promptKey: 'core_role_objectives',
    category: 'step4',
    fieldName: 'Core Role Objectives',
    description: 'Generate SMART objectives for the role',
    promptTemplate: `Based on the business overview, challenges, and goals, generate 6-10 SMART objectives for this role.
Each objective should:
- Be specific and measurable
- Align with business goals
- Address identified challenges
- Have implied timeframes (but don't show dates in the output)
- Focus on outcomes, not activities

Format each objective as a clear, action-oriented statement.
Prioritize by business impact.`,
    variables: { 
      businessOverview: 'string',
      currentChallenges: 'string',
      goals12Months: 'string',
      teamStructure: 'object'
    },
    examples: 'Reduce quote response time to under 2 hours for all inquiries\nIncrease customer retention rate to 85% through improved communication',
    isActive: true,
    version: 1
  },

  // Step 5 - Key Tasks
  {
    promptKey: 'key_tasks_communication',
    category: 'step5',
    fieldName: 'Communication Tasks',
    description: 'Generate communication-related tasks',
    promptTemplate: `Generate 5-7 key communication tasks based on the role and business needs.
Format each task as: [Verb] [Noun] [Tool/Method] [Frequency]
Examples:
- Send project updates via email weekly
- Conduct team meetings on Zoom biweekly
- Respond to customer inquiries through CRM daily

Also explain how these tasks contribute to business success.`,
    variables: { 
      businessOverview: 'string',
      communicationStyle: 'string',
      preferredContact: 'string'
    },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'key_tasks_bookkeeping',
    category: 'step5',
    fieldName: 'Bookkeeping Tasks',
    description: 'Generate bookkeeping and financial tasks',
    promptTemplate: `Generate 5-7 key bookkeeping/financial tasks based on the business needs.
Format each task as: [Verb] [Noun] [Tool/Method] [Frequency]
Examples:
- Reconcile bank statements in QuickBooks monthly
- Process invoices through Xero weekly
- Generate financial reports for management monthly

Explain how these tasks ensure financial health.`,
    variables: { 
      businessOverview: 'string',
      softwareTools: 'array'
    },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'key_tasks_operations',
    category: 'step5',
    fieldName: 'Operations/Compliance Tasks',
    description: 'Generate operational and compliance tasks',
    promptTemplate: `Generate 5-7 key operations/compliance tasks.
Format each task as: [Verb] [Noun] [Tool/Method] [Frequency]
Examples:
- Update compliance documentation quarterly
- Monitor quality metrics in dashboard daily
- Review safety procedures monthly

Explain how these tasks maintain operational excellence.`,
    variables: { 
      businessOverview: 'string',
      currentChallenges: 'string'
    },
    examples: null,
    isActive: true,
    version: 1
  },
  {
    promptKey: 'key_tasks_systems',
    category: 'step5',
    fieldName: 'Systems/Processes Tasks',
    description: 'Generate system and process improvement tasks',
    promptTemplate: `Generate 5-7 key systems/process improvement tasks.
Format each task as: [Verb] [Noun] [Tool/Method] [Frequency]
Examples:
- Optimize workflow processes monthly
- Update standard operating procedures quarterly
- Implement automation tools as needed

Explain how these tasks drive efficiency and growth.`,
    variables: { 
      businessOverview: 'string',
      goals12Months: 'string',
      softwareTools: 'array'
    },
    examples: null,
    isActive: true,
    version: 1
  }
];

async function seedPrompts() {
  console.log('Starting to seed analysis prompts...');
  
  try {
    // Clear existing prompts (optional - remove this if you want to preserve existing data)
    await db.delete(analysisPrompts).execute();
    console.log('Cleared existing prompts');
    
    // Insert default prompts
    for (const prompt of defaultPrompts) {
      await db.insert(analysisPrompts).values({
        ...prompt,
        createdAt: new Date(),
        updatedAt: new Date()
      }).execute();
      console.log(`Inserted prompt: ${prompt.promptKey}`);
    }
    
    console.log(`Successfully seeded ${defaultPrompts.length} analysis prompts`);
  } catch (error) {
    console.error('Error seeding prompts:', error);
    throw error;
  }
}

// Run the seeding if this file is executed directly
seedPrompts()
  .then(() => {
    console.log('Seeding completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });

export { seedPrompts };