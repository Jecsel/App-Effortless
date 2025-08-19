// Comprehensive timezone data with cities and offsets
export interface TimezoneOption {
  value: string;
  label: string;
  offset: string;
  offsetMinutes: number;
}

export const timezones: TimezoneOption[] = [
  // UTC/GMT
  { value: 'UTC', label: 'UTC', offset: 'GMT+00:00', offsetMinutes: 0 },
  
  // Americas
  { value: 'America/Los_Angeles', label: 'Los Angeles', offset: 'GMT-08:00', offsetMinutes: -480 },
  { value: 'America/Denver', label: 'Denver', offset: 'GMT-07:00', offsetMinutes: -420 },
  { value: 'America/Chicago', label: 'Chicago', offset: 'GMT-06:00', offsetMinutes: -360 },
  { value: 'America/New_York', label: 'New York', offset: 'GMT-05:00', offsetMinutes: -300 },
  { value: 'America/Toronto', label: 'Toronto', offset: 'GMT-05:00', offsetMinutes: -300 },
  { value: 'America/Halifax', label: 'Halifax', offset: 'GMT-04:00', offsetMinutes: -240 },
  { value: 'America/Sao_Paulo', label: 'São Paulo', offset: 'GMT-03:00', offsetMinutes: -180 },
  { value: 'America/Buenos_Aires', label: 'Buenos Aires', offset: 'GMT-03:00', offsetMinutes: -180 },
  { value: 'America/Mexico_City', label: 'Mexico City', offset: 'GMT-06:00', offsetMinutes: -360 },
  { value: 'America/Vancouver', label: 'Vancouver', offset: 'GMT-08:00', offsetMinutes: -480 },
  { value: 'America/Phoenix', label: 'Phoenix', offset: 'GMT-07:00', offsetMinutes: -420 },
  { value: 'America/Bogota', label: 'Bogotá', offset: 'GMT-05:00', offsetMinutes: -300 },
  { value: 'America/Lima', label: 'Lima', offset: 'GMT-05:00', offsetMinutes: -300 },
  { value: 'America/Santiago', label: 'Santiago', offset: 'GMT-03:00', offsetMinutes: -180 },
  { value: 'America/Caracas', label: 'Caracas', offset: 'GMT-04:00', offsetMinutes: -240 },
  
  // Europe
  { value: 'Europe/London', label: 'London', offset: 'GMT+00:00', offsetMinutes: 0 },
  { value: 'Europe/Paris', label: 'Paris', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Berlin', label: 'Berlin', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Madrid', label: 'Madrid', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Rome', label: 'Rome', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Amsterdam', label: 'Amsterdam', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Brussels', label: 'Brussels', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Vienna', label: 'Vienna', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Stockholm', label: 'Stockholm', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Europe/Athens', label: 'Athens', offset: 'GMT+02:00', offsetMinutes: 120 },
  { value: 'Europe/Helsinki', label: 'Helsinki', offset: 'GMT+02:00', offsetMinutes: 120 },
  { value: 'Europe/Moscow', label: 'Moscow', offset: 'GMT+03:00', offsetMinutes: 180 },
  { value: 'Europe/Istanbul', label: 'Istanbul', offset: 'GMT+03:00', offsetMinutes: 180 },
  { value: 'Europe/Lisbon', label: 'Lisbon', offset: 'GMT+00:00', offsetMinutes: 0 },
  { value: 'Europe/Dublin', label: 'Dublin', offset: 'GMT+00:00', offsetMinutes: 0 },
  { value: 'Europe/Warsaw', label: 'Warsaw', offset: 'GMT+01:00', offsetMinutes: 60 },
  
  // Asia
  { value: 'Asia/Dubai', label: 'Dubai', offset: 'GMT+04:00', offsetMinutes: 240 },
  { value: 'Asia/Karachi', label: 'Karachi', offset: 'GMT+05:00', offsetMinutes: 300 },
  { value: 'Asia/Kolkata', label: 'Mumbai/Delhi', offset: 'GMT+05:30', offsetMinutes: 330 },
  { value: 'Asia/Dhaka', label: 'Dhaka', offset: 'GMT+06:00', offsetMinutes: 360 },
  { value: 'Asia/Bangkok', label: 'Bangkok', offset: 'GMT+07:00', offsetMinutes: 420 },
  { value: 'Asia/Jakarta', label: 'Jakarta', offset: 'GMT+07:00', offsetMinutes: 420 },
  { value: 'Asia/Singapore', label: 'Singapore', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Hong_Kong', label: 'Hong Kong', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Shanghai', label: 'Beijing/Shanghai', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Taipei', label: 'Taipei', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Seoul', label: 'Seoul', offset: 'GMT+09:00', offsetMinutes: 540 },
  { value: 'Asia/Tokyo', label: 'Tokyo', offset: 'GMT+09:00', offsetMinutes: 540 },
  { value: 'Asia/Manila', label: 'Manila', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Kuala_Lumpur', label: 'Kuala Lumpur', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Asia/Ho_Chi_Minh', label: 'Ho Chi Minh City', offset: 'GMT+07:00', offsetMinutes: 420 },
  { value: 'Asia/Jerusalem', label: 'Jerusalem', offset: 'GMT+02:00', offsetMinutes: 120 },
  { value: 'Asia/Riyadh', label: 'Riyadh', offset: 'GMT+03:00', offsetMinutes: 180 },
  { value: 'Asia/Tehran', label: 'Tehran', offset: 'GMT+03:30', offsetMinutes: 210 },
  
  // Africa
  { value: 'Africa/Cairo', label: 'Cairo', offset: 'GMT+02:00', offsetMinutes: 120 },
  { value: 'Africa/Johannesburg', label: 'Johannesburg', offset: 'GMT+02:00', offsetMinutes: 120 },
  { value: 'Africa/Lagos', label: 'Lagos', offset: 'GMT+01:00', offsetMinutes: 60 },
  { value: 'Africa/Nairobi', label: 'Nairobi', offset: 'GMT+03:00', offsetMinutes: 180 },
  { value: 'Africa/Casablanca', label: 'Casablanca', offset: 'GMT+00:00', offsetMinutes: 0 },
  { value: 'Africa/Cape_Town', label: 'Cape Town', offset: 'GMT+02:00', offsetMinutes: 120 },
  
  // Oceania
  { value: 'Australia/Sydney', label: 'Sydney', offset: 'GMT+11:00', offsetMinutes: 660 },
  { value: 'Australia/Melbourne', label: 'Melbourne', offset: 'GMT+11:00', offsetMinutes: 660 },
  { value: 'Australia/Brisbane', label: 'Brisbane', offset: 'GMT+10:00', offsetMinutes: 600 },
  { value: 'Australia/Perth', label: 'Perth', offset: 'GMT+08:00', offsetMinutes: 480 },
  { value: 'Australia/Adelaide', label: 'Adelaide', offset: 'GMT+10:30', offsetMinutes: 630 },
  { value: 'Australia/Hobart', label: 'Hobart', offset: 'GMT+11:00', offsetMinutes: 660 },
  { value: 'Australia/Darwin', label: 'Darwin', offset: 'GMT+09:30', offsetMinutes: 570 },
  { value: 'Pacific/Auckland', label: 'Auckland', offset: 'GMT+13:00', offsetMinutes: 780 },
  { value: 'Pacific/Wellington', label: 'Wellington', offset: 'GMT+13:00', offsetMinutes: 780 },
  { value: 'Pacific/Fiji', label: 'Fiji', offset: 'GMT+12:00', offsetMinutes: 720 },
  { value: 'Pacific/Honolulu', label: 'Honolulu', offset: 'GMT-10:00', offsetMinutes: -600 },
];

// Sort by offset, then alphabetically
export const sortedTimezones = [...timezones].sort((a, b) => {
  if (a.offsetMinutes !== b.offsetMinutes) {
    return a.offsetMinutes - b.offsetMinutes;
  }
  return a.label.localeCompare(b.label);
});

// Helper function to detect user's timezone
export function detectUserTimezone(): string {
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Handle browser-specific timezone names
    const timezoneMap: Record<string, string> = {
      'Australian Eastern Time (implied)': 'Australia/Sydney',
      'Australian Eastern Time': 'Australia/Sydney',
      'Australian Central Time': 'Australia/Adelaide',
      'Australian Western Time': 'Australia/Perth',
      'New Zealand Time': 'Pacific/Auckland',
      'Eastern Time': 'America/New_York',
      'Central Time': 'America/Chicago',
      'Mountain Time': 'America/Denver',
      'Pacific Time': 'America/Los_Angeles',
    };
    
    // Check if we need to map the timezone
    if (timezoneMap[timezone]) {
      return timezoneMap[timezone];
    }
    
    // Return the detected timezone if it's already a valid IANA identifier
    return timezone;
  } catch (error) {
    console.error('Failed to detect timezone:', error);
    return 'UTC';
  }
}

// Helper function to get timezone option by value
export function getTimezoneOption(value: string): TimezoneOption | undefined {
  // First try exact match
  let option = timezones.find(tz => tz.value === value);
  
  // If no exact match and it's a timezone ID, try to find a close match
  if (!option && value.includes('/')) {
    // Try to match by city name
    const city = value.split('/').pop()?.replace(/_/g, ' ');
    if (city) {
      option = timezones.find(tz => 
        tz.label.toLowerCase().includes(city.toLowerCase()) ||
        tz.value.toLowerCase().includes(city.toLowerCase())
      );
    }
  }
  
  return option;
}

// Helper function to format timezone for display
export function formatTimezoneDisplay(option: TimezoneOption): string {
  return `${option.label} (${option.offset})`;
}

// Helper function to get current time in a timezone
export function getCurrentTimeInTimezone(timezone: string): string {
  try {
    const date = new Date();
    const options: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    };
    return date.toLocaleTimeString('en-US', options);
  } catch (error) {
    return '';
  }
}