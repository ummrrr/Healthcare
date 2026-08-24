/**
 * Google Calendar API Integration with OAuth 2.0
 * Conforms strictly to PRD Section 3.6 (FR-26) and NFR-4.
 */

export interface CalendarEventPayload {
  summary: string;
  description: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  patientEmail: string;
  patientName: string;
  doctorEmail: string;
  doctorName: string;
}

export function getGoogleAuthUrl(state?: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/calendar/callback';
  
  if (!clientId) {
    return '#';
  }

  const scope = encodeURIComponent('https://www.googleapis.com/auth/calendar.events');
  return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&response_type=code&scope=${scope}&access_type=offline&prompt=consent${
    state ? `&state=${encodeURIComponent(state)}` : ''
  }`;
}

export async function exchangeGoogleCodeForTokens(code: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
} | null> {
  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/calendar/callback',
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      console.warn('[GOOGLE CALENDAR] Token exchange failed:', await response.text());
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('[GOOGLE CALENDAR] Error exchanging code for tokens:', error);
    return null;
  }
}

/**
 * Creates a Google Calendar Event via OAuth / REST API
 * Gracefully degrades if credentials are not configured.
 */
export async function createGoogleCalendarEvent(
  payload: CalendarEventPayload,
  accessToken?: string
): Promise<{ success: boolean; eventId: string }> {
  const token = accessToken || process.env.GOOGLE_ACCESS_TOKEN;

  if (!token) {
    // Graceful offline mock event ID (FR-23 / NFR-2)
    const simulatedEventId = `gcal-mock-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    console.log(`[GOOGLE CALENDAR SYNC] Created simulated calendar event #${simulatedEventId} for ${payload.summary}`);
    return { success: true, eventId: simulatedEventId };
  }

  try {
    const eventBody = {
      summary: payload.summary,
      description: payload.description,
      location: payload.location || 'Healthcare Clinic Consultation Suite',
      start: {
        dateTime: payload.startTime.toISOString(),
      },
      end: {
        dateTime: payload.endTime.toISOString(),
      },
      attendees: [
        { email: payload.patientEmail, displayName: payload.patientName },
        { email: payload.doctorEmail, displayName: payload.doctorName },
      ],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 },
          { method: 'popup', minutes: 30 },
        ],
      },
    };

    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    });

    if (res.ok) {
      const data = await res.json();
      return { success: true, eventId: data.id };
    } else {
      console.warn('[GOOGLE CALENDAR API ERROR] createEvent failed:', await res.text());
      return { success: false, eventId: `gcal-fallback-${Date.now()}` };
    }
  } catch (err: any) {
    console.error('[GOOGLE CALENDAR] Network exception:', err);
    return { success: false, eventId: `gcal-fallback-${Date.now()}` };
  }
}

/**
 * Updates a Google Calendar Event on Reschedule
 */
export async function updateGoogleCalendarEvent(
  eventId: string,
  startTime: Date,
  endTime: Date,
  accessToken?: string
): Promise<{ success: boolean }> {
  const token = accessToken || process.env.GOOGLE_ACCESS_TOKEN;

  if (!token || eventId.startsWith('gcal-mock') || eventId.startsWith('gcal-fallback')) {
    console.log(`[GOOGLE CALENDAR SYNC] Updated simulated event #${eventId} to ${startTime.toISOString()}`);
    return { success: true };
  }

  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}?sendUpdates=all`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        start: { dateTime: startTime.toISOString() },
        end: { dateTime: endTime.toISOString() },
      }),
    });

    return { success: res.ok };
  } catch (err) {
    console.error('[GOOGLE CALENDAR] Update failed:', err);
    return { success: false };
  }
}

/**
 * Deletes a Google Calendar Event on Cancellation
 */
export async function deleteGoogleCalendarEvent(
  eventId: string,
  accessToken?: string
): Promise<{ success: boolean }> {
  const token = accessToken || process.env.GOOGLE_ACCESS_TOKEN;

  if (!token || eventId.startsWith('gcal-mock') || eventId.startsWith('gcal-fallback')) {
    console.log(`[GOOGLE CALENDAR SYNC] Deleted simulated event #${eventId}`);
    return { success: true };
  }

  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}?sendUpdates=all`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return { success: res.ok };
  } catch (err) {
    console.error('[GOOGLE CALENDAR] Delete failed:', err);
    return { success: false };
  }
}
