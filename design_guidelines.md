# AgentMail SDK Interface - Design Guidelines

## Design Approach

**System**: Modern Dashboard Design (inspired by Linear, Vercel, and Stripe dashboard patterns)
**Rationale**: Developer-focused productivity tool requiring clarity, efficiency, and professional aesthetics. Clean, functional interface prioritizing usability over visual flourish.

**Core Principles**:
- Clarity and readability above all
- Immediate feedback for actions
- Scannable information hierarchy
- Professional, trustworthy appearance

## Typography

**Font Families**:
- Primary: Inter (via Google Fonts) - UI elements, body text
- Monospace: JetBrains Mono - API keys, email addresses, code snippets

**Type Scale**:
- Page Title: text-3xl font-semibold
- Section Headers: text-xl font-semibold
- Card Titles: text-lg font-medium
- Body Text: text-base font-normal
- Labels: text-sm font-medium
- Helper Text: text-sm text-muted-foreground
- Code/Data: text-sm font-mono

## Layout System

**Spacing Primitives**: Use Tailwind units of 2, 4, 6, 8, 12, and 16 consistently
- Component padding: p-4 to p-6
- Section spacing: gap-6 to gap-8
- Page margins: px-4 md:px-8
- Vertical rhythm: space-y-6 for sections, space-y-4 for grouped elements

**Container Structure**:
- Max width: max-w-6xl mx-auto
- Page padding: px-4 sm:px-6 lg:px-8
- Content sections: py-8 to py-12

## Component Library

### Navigation/Header
- Simple top bar with logo/title on left
- Minimal height (h-16)
- Border bottom for definition
- No complex navigation - single page app

### Dashboard Cards
- White background with subtle border (border border-gray-200)
- Rounded corners: rounded-lg
- Padding: p-6
- Shadow: subtle or none (shadow-sm on hover)
- Card header with icon + title
- Organized in grid: grid grid-cols-1 lg:grid-cols-2 gap-6

### Action Buttons
- Primary CTA: Shadcn default button styling
- Use "Create Inbox" and "Send Test Email" as primary actions
- Full width on mobile, fixed width on desktop (w-full sm:w-auto)
- Icon + text combinations where appropriate

### Data Display
- Inbox details in definition list format
- Key-value pairs with clear hierarchy
- Copyable elements (inbox addresses, IDs) with copy button
- Monospace font for technical data
- Success/info badges for status indicators

### Form Elements
- Text inputs for email recipient, subject, body
- Textarea for email content (min-h-32)
- Clear labels above inputs
- Helper text below inputs when needed
- Validation states with appropriate messaging

### Status & Feedback
- Toast notifications for success/error states
- Inline success messages with checkmark icons
- Loading states with spinners
- Clear error messages with retry options

### Information Panels
- API response display in expandable/collapsible sections
- JSON/code formatting with syntax highlighting consideration
- Read-only code blocks with copy functionality

## Page Layout Structure

**Main Dashboard View**:

1. **Header Section**
   - App title "AgentMail SDK Dashboard"
   - Subtitle explaining functionality
   - No hero image needed
   - Padding: py-6

2. **Quick Actions Area** (2-column grid on desktop)
   - Left card: "Create New Inbox"
     - Icon (mail icon)
     - Description text
     - Primary action button
     - Recent inboxes list (if applicable)
   
   - Right card: "Send Test Email"
     - Icon (send icon)
     - Form fields (to, subject, body)
     - Send button
     - Requires inbox selection/creation

3. **Active Inboxes Section**
   - Cards displaying created inbox details
   - Shows: email address, inbox ID, domain
   - Copy buttons for each field
   - Timestamp of creation
   - Grid layout: grid-cols-1 md:grid-cols-2 gap-4

4. **Activity Log** (optional enhancement)
   - Recent actions/emails
   - Simple list format
   - Timestamps and status indicators

## Visual Treatment Notes

- Avoid heavy shadows; prefer subtle borders for definition
- Use icons from Lucide React (compatible with Shadcn)
- Maintain generous whitespace - don't crowd elements
- Status indicators: subtle colored backgrounds (green for success, red for error, blue for info)
- Interactive elements have clear hover states
- Focus states follow accessibility standards

## Responsive Behavior

- Mobile: Single column stack, full-width cards
- Tablet: Begin 2-column layouts for cards
- Desktop: Full 2-column grid, optimal reading widths

## Animation Guidelines

Minimal animations for:
- Button clicks (subtle scale/opacity)
- Toast notifications (slide in)
- Loading spinners
- No page transitions or scroll animations

## Images

**No hero images required** - This is a functional dashboard, not a marketing page. Any imagery should be functional (icons representing mail, inbox, send actions from icon library).