# Vacay Planning Application

**Vacay Planning** is a modern, high-performance, responsive travel planning and itinerary management application. It bridges the gap between chaotic trip planning and clean, actionable timelines by leveraging Apple iOS-styled design principles, real-time Firestore persistence, and advanced AI parsing tools to synthesize massive amounts of data into an elegant vacation outline.

---

## 🌟 Key Features

### Restaurants
- Open **Restaurants** in the sidebar or **More → Restaurants** on mobile. Save a name without a date, add notes and a link, and use **Region** to group ideas by city or neighborhood. You can also choose **Save idea** from **Find food** results.
- Choose **Find** to search by name and region or enter a street address. Select a match or use **Drop pin** to place the restaurant on the map. Ideas stay off daily routes.
- Choose **Add reservation** to record a date and optional time and confirmation number. The same meal appears on the timeline and calendar. To keep the idea and remove the meal from your schedule, edit the restaurant, uncheck the reservation and choose **Save as idea**. These changes only update your trip and never make or cancel a booking with a restaurant.

### Calendar, timeline notes, photos, and appearance
- On mobile, **Calendar** sits beside **Timeline** and **Map** sits beside **Add**. Open **More** to find **Costs**. You can also open **Calendar** from the timeline header or desktop sidebar.
- On mobile, swipe sideways in **Day** to change the date, then scroll vertically through the hours. In **2 days**, scroll freely between dates. Desktop offers **Day**, **3 days**, and **Week**. Select a date to use it for new items. When you return to Calendar in the same browser tab, each trip remembers its view, selected date, and scroll position.
- Hover over an event or focus it with the keyboard to see its details. Click or tap for the full preview and choose **Edit** to open the form.
- Select the address in a calendar preview to center the trip map on the event. For a place without a saved pin, the app looks up the address and shows a temporary match. Use **Edit** to save a specific location.
- Choose **Add overview** under a date or click its existing text to edit the plan shared with the timeline. Clear the text and choose **Remove overview** to delete it.
- In **Edit details**, choose **Add end time** to focus the time field with a suggestion 2½ hours after the start. The date rolls forward at midnight unless you already set a later end date. Without a start time, the end time stays blank.
- Click an empty time slot to start a new item or drag across the grid to set both start and end times. Selections snap to 15 minutes and can cross dates. On touchscreens, tap for a start time or hold briefly before dragging. With a keyboard, tab to a day, choose a time with ↑ or ↓ and press Enter. Press Escape while dragging to cancel. Choose **Add item** to save to the calendar and timeline.
- Drag an event by its body (use the grip on touchscreens) to change its date and time in 15-minute steps. Drop on a date header or navigation arrow to keep its time. Drag from **Any time** onto the grid to set a start time. The timeline updates automatically.
- Drag the top or bottom edge to adjust the start or end. Events without an end time keep a 2½-hour estimate until resized. Multi-day stays and rentals have separate arrival and departure markers that you can move independently.
- When you reschedule an activity, its **Book by** date stays the same if it still falls within the booking window. An earlier deadline moves to opening day and a later deadline moves to the activity date.
- After a calendar move or resize, the popup shows any adjusted deadline. Choose **Undo** within eight seconds to restore the previous schedule, timeline order, and deadline for the most recent change.
- Choose **Add important note** on any timeline card or use the pencil on an existing note. Save with **Save note** or Ctrl/⌘ + Enter. Escape cancels the edit. Clear the text and choose **Remove note** to delete it.
- In **Edit details**, select **Change photo** or **Add photo** to choose a file or paste an HTTPS image link. Choose **Use category icon** to remove the photo. Unavailable images fall back to the category icon.
- **Day descriptions**: Add a short overview above each day's activities. Plans are saved by calendar date, stay visible when categories are filtered, and are included in the Summary and Excel export. Empty days between trip stops can have plans too.
- **Dark / Light**: Choose under **Settings → Appearance**. Dark uses quiet tonal surfaces over a soft wash of the selected theme's colors; Light uses simple white surfaces, restrained blue accents, and readable dark text throughout the app. The choice is remembered on this device.

### 🔹 Modern Nav Controls
- **Minimalist Layout**: Icon-only floating menus (Sparkle Menu and View Switcher) for a clean, distraction-free aesthetic.
- **iOS-Inspired Aesthetics**: 60px glassmorphic buttons with spring-curved transitions and balanced 50/50 desktop split-view.

### 🔹 AI Itinerary Ingestion
- **Email Parser**: Paste raw booking confirmations and Gemini 2.5 Flash will digest, categorize, and intelligently map them into your timeline.
- **Dining Discovery 2.0**: Overhauled "Dining Scout" finds local gems (HappyCow/Veggies) near any stop with **automated geocoding** and relative distance estimates (e.g. "0.4 miles away").
- **Hotel Check-in Extraction**: Automatically identifies "Check-in after" and "Check-out by" times to ensure perfect arrival coordination.
- **Nominatim Geocoder**: Every AI-parsed and scouted location is silently validated against OpenStreetMap, resolving precise coordinates and snapping map routes instantly.

### 🔹 Dynamic Trip Outlining
- **Trip Synopsis**: Generate a beautifully written AI summary of your entire journey's vibe and destination trajectory with one click.
- **Balanced Desktop Split**: A 50/50 grid layout provides equal real-estate for the Timeline and Map on desktop screens.
- **Advanced Reordering**: Full drag-and-drop support for all items, including hotel check-outs and rental car returns, automatically recalculating routes and stay durations.

### 🔹 Leaflet Destination Mapping
- **Interactive Map**: Visualize your stops on a reactive vector map.
- **Dynamic Control**: The left-side Sparkle menu automatically hides in the map view to provide an unobstructed view of the map legend and navigation markers.
- **OSRM Pathfinding**: Automatically draws organic road-routing splines between Destinations in chronological order. Fixed logic re-calculates paths instantly upon itinerary changes.

### 🔹 Travel Power Modules
- **Todo System**: Trip checklists with due-date tracking, overdue highlighting, inline edit, and drag-to-reorder via grip handle.
- **Global Event Filtering**: Toggle visibility for specific categories (Flights, Hotels, Rentals, Activities, etc.) across both the Timeline and Map via the Sidebar to focus on specific trip segments.
- **Cost Tracker**: Comprehensive expense dashboard aggregating itinerary costs with paid/remaining split tracking and over-budget alerts.
- **Weather Suite**: Integrated daily forecasts via Open-Meteo API with **5-year historical precipitation averages** (rainfall + snowfall in inches) and daily H/L aggregated across all stops.
- **Enhanced Grouping**: Multi-leg flight grouping and automated rental car pickup/return cycle splitting.

### 🔹 Gear & Packing
- **Personalized Packing List**: Specialized gear management view with categorized grouping (**Luggage**, **Carry-on**, **Other**). 
- **Tactile Categorization**: Uses premium segmented controls for fast, visual gear organization.
- **No-Deadline Interface**: Streamlined purely for inventory tracking, removing the clutter of due dates for packing tasks.

### 🔹 Financial Management
- Costs are grouped into Car Rental, Flights, Transit, Gas, Dining, Lodging, Souvenirs, and Other.
- **Settlement Engine**: `paidAmount` field on itinerary items and manual expenses with over-budget detection (highlighted in red).
- **Deep Linking**: Clickable expense rows trigger itinerary editing directly from the Costs screen.
- In **Costs → Category Breakdown**, select a row to review the total, payments, outstanding balance and all included items. Select an item to edit its itinerary entry or manual expense.
- **Global Orchestration**: Centralized modal management for consistent, cross-screen editing.

### 🔹 Climatic Intelligence
- **Historical Precipitation**: 5-year averaged rainfall and snowfall data (imperial units) replaces subjective condition labels.
- **Daily H/L Aggregation**: Timeline day headers display the range of high/low temps across all stops for that day.
- **Animated Refresh**: Spinning animation on the weather update button provides tactile feedback.

### 🔹 Visual Design & Themes
- **Calm, layered surfaces**: Cards, lists, and forms sit on flat tonal surfaces that share one scale for corner radii, spacing, and type. Frosted glass is reserved for floating chrome: screen headers, the navigation bar and rail, and the Settings panel.
- **Clear action hierarchy**: Solid blue is kept for a view's main action. Secondary actions are tonal, and destructive ones are tinted red.
- **12 Themes**: Default, Sunset, Midnight, Forest, Aurora, Desert Rose, Deep Ocean, Vulcan, Sakura, Cyberpunk, Slate, and Black — chosen from swatches under **Settings → Appearance** while Dark is selected.
- **Ambient Background**: Three blurred color blobs sit behind all content as a soft wash, with colors driven by the selected theme.

---

## 🏗️ Architecture Matrix

### 🖥️ Frontend (Web App)
- **Framework**: `React.js` via `Vite`
- **State Management**: `Zustand` (Global `useTripStore.ts`)
- **Routing**: `React Router v6`
- **Component Styling**: Custom vanilla CSS built on shared design tokens, with no CSS framework. `src/index.css` holds the tokens and app chrome, `src/ui.css` the reusable primitives (buttons, cards, list rows, forms, dialogs) and per-screen styles, and `src/appearance.css` the Dark and Light palettes with their overrides.
- **Icons**: `Lucide-React`
- **Map Vector Engine**: `react-leaflet` / `leaflet`

### 🔧 Backend (Server & Database)
- **Service Chassis**: `Firebase Cloud Functions 2nd Gen`
- **Routing Engine**: `Express.js`
- **Database**: `Firebase Firestore` (NoSQL Realtime database)
- **Auth**: `Firebase Authentication` (Email / Credential flows)
- **AI Processing**: `@google/genai` (Gemini 2.5 Flash SDK)

### 🌍 Third-Party Interfacing APIs
- **Google Gemini API**: Synthesizes and extracts trip arrays and generates 1-paragraph trip outline synopses.
- **OpenStreetMap (OSM) / Nominatim**: Resolves plain text query addresses (e.g. "Space Needle") into reverse-geocoded precise decimals, protected by a recursive 1.2s delay logic to respect public DDoSing tolerances.
- **OSRM (Open Source Routing Machine)**: Fetches real-time driving paths drawing organic splines between mapping pins on the Destination timeline.

---

## 📦 Third-Party Software

### Frontend Libraries
- **React & Vite**: Core UI framework and lightning-fast development build tool.
- **Zustand**: Minimalist and high-performance state management for handling trip data globally.
- **Lucide React**: Beautifully crafted open-source icons for Apple-style UI semantics.
- **Leaflet & React-Leaflet**: Open-source mapping engine and its React wrapper for interactive destination pins.
- **React Router**: Industry-standard navigational routing and history management.
- **DND Kit**: Accessible, robust drag-and-drop primitives used for timeline reordering.
- **Firebase SDK**: Client-side library for seamless Firestore and Auth interactions.

### Backend Infrastructure
- **Express.js**: Fast, unopinionated web framework for Node.js powering the API layer.
- **Firebase Admin & Functions**: Cloud-native serverless environment for executing secure backend logic.
- **@google/genai**: Official SDK for low-latency interfacing with Gemini 2.5 models.
- **CORS**: Middleware for controlling secure cross-origin resource sharing between domains.
- **Dotenv**: Zero-dependency module that loads environment variables for security.
- **Jest & TS-Jest**: Comprehensive testing framework used for backend logic verification.

---

## 🗺️ Application Workflows & Diagrams

### User Input Pipeline
Whenever a user adds an activity, either through our rich-data modal or via the magical AI text extraction system, the lifecycle of that data scales linearly through our models before resolving gracefully on the frontend.

```mermaid
flowchart TD
  A[User Inputs Data] --> B{Entry Method}
  B -->|AI Parse| C[Express Route: /api/parse-email]
  B -->|Manual Form| D[Validate Form Elements client-side]
  C --> E[Gemini 2.5 synthesizes raw JSON array]
  E --> F[Nominatim API validates coordinates]
  F --> G[Returns mapped Array to Frontend Payload]
  D --> H((Zustand App Store))
  G --> H
  H --> I[(Firestore Synchronizer)]
  I <--> J[Active Realtime Sync]
```

### Global UI Routing Diagram
The application centers around an abstract floating control module which manipulates overarching global routing and spawns contextual editing modalities.

```mermaid
stateDiagram-v2
  [*] --> TripSelector
  TripSelector --> ActiveTrip: Select Trip
  
  state ActiveTrip {
    direction LR
    Timeline(Calendar) <--> Summary(Book)
    Timeline(Calendar) <--> Map(Compass)
    Timeline(Calendar) <--> Todo(CheckSquare)
    Timeline(Calendar) <--> Costs(Wallet)
    Timeline(Calendar) <--> Weather(CloudSun)
    
    note right of Timeline(Calendar)
      Features Draggable DND, Local Timelines,
      and Editing
    end note
  }
  
  ActiveTrip --> GlobalControls : App.tsx Overlay
  GlobalControls --> SparkleMenu : Hover Trigger
  GlobalControls --> ViewSwitcher : Navigation Trigger
  ViewSwitcher --> Todo
  ViewSwitcher --> Costs
  ViewSwitcher --> Weather
  SparkleMenu --> AddNoteModal
  SparkleMenu --> ParseAIModal
  SparkleMenu --> EditActivityModal
```

---

## ⚙️ Development Initialization

**Requirements**: NodeJS `>= 18.x`, NPM

1. **Clone & Install**:
   ```bash
   # Terminal A - Webapp
   cd webapp
   npm install
   
   # Terminal B - Backend
   cd backend
   npm install
   ```
   
2. **Setup Environments Phase**:
   Ensure you duplicate `.env.example` inside `webapp` to `.env` and map your Firebase `VITE_FIREBASE_` config keys.
   Ensure you duplicate `.env.example` inside `backend` to `.env` and map your `GEMINI_API_KEY`.

3. **Start Servers**:
   ```bash
   # Terminal A - Webapp
   npm run dev
   
   # Terminal B - Backend
   npm run build:watch
   npm run dev
   ```

*(Note: Production rollouts leverage `firebase deploy` across hosting, functions, and firestore triggers.)*

### Timeline photo storage

Device uploads use the Firebase Storage bucket configured by `VITE_FIREBASE_STORAGE_BUCKET`. Enable that bucket in the Firebase project and deploy the included rules with `firebase deploy --only storage` before using uploads in production. HTTPS image links work independently of Storage.

The browser accepts JPG, PNG, WebP, and GIF files up to 10 MB, converts them to a static JPEG with a maximum edge of 960 pixels, and uploads at most 1 MB. Trip documents store an optional `imageUrl`; day plans use an optional `dayDescriptions` map keyed by `YYYY-MM-DD`. Existing trips need no migration.

Storage SDK access is limited to the signed-in owner under `users/{uid}/itinerary-images/`. Download URLs are bearer links, so anyone with a link can view that photo. Failed saves discard newly uploaded files. Successfully saved images are retained when replaced or removed because copied trips may still reference them; automatic orphan cleanup is not included.

### Frontend validation

From `webapp`, run `npm test` for the focused appearance, timeline, persistence, and upload tests, and `npm run build` for the production build. `npm run test:preview` opens a separate local fixture at `http://127.0.0.1:5174` with a sample Paris trip and mocked Firebase services; its edits stay in browser storage and never update real trips. The fixture is excluded from the production build.

---

### Phase 53 (v1.26.0): Weather Accuracy & Detail
### Phase 54 (v1.27.0): Weather Accuracy & Detail
- **Smart Data Fetching**:
  - Implemented automated range splitting at the 16-day forecast mark.
  - Hybrid results showing Live Forecast for first part and Historical averages for the tail end of long trips.
- **Interactive Details**:
  - Clickable weather cards opening a premium glassmorphic modal with high-res icons and precipitation depth (inches).

### Phase 53 (v1.26.5): Weather Accuracy & Detail
- **Smart Splitting**: Refactored `fetchWeather` to split requests at T+16 threshold. Concurrent Forecast/Historical fetching.
- **Weather Detail Modal**: Interactivity on `WeatherScreen.tsx` allowing users to inspect precipitation and larger icons.

### Phase 52 (v1.26.0): Weather Polish
- **Sync Indicators**: Added `isWeatherRefreshing` to store. Integrated spinning `RefreshCw` icons in Timeline day headers and Weather screen button.

### Phase 51 (v1.25.5): Summary Cleanup & Flight Grouping
- **Grouping Logic**: Implemented 1-dimensional grouping for flights sharing the same day and contiguous index.
- **Hike Stats**: Injected hiking metadata into `SummaryItemCard`.

### Phase 50 (v1.25.0): Weather Sync & Currency
- **Currency Formatting**: Enforced `.toFixed(2)` globally.
- **Weather Store Fetching**: Centralized `refreshWeather` logic.

### Phase 49 (v1.22.0): AllTrails Robustness
- **Mobile Share Support**:
  - Enhanced the AllTrails Quick Import tool to intelligently handle and sanitize links shared from the mobile app.

### Phase 47 (v1.21.0): Premium Export & Scraper
- **Professional Portability**:
  - Upgraded export to high-fidelity **Excel (.xlsx)** format with professional styling, themed categories, and balance summaries for Google Sheets.
- **Automated Hiking Stats**:
  - Integrated **AllTrails Scraper** to automatically populate hiking items with trail stats (Distance, Difficulty, Elevation) via direct link parsing.

### Phase 46 (v1.20.0): Per-Stop Weather & Dynamic Aggregation
- **Stop-Level Forecasts**:
  - Implemented granular weather fetching for every Hotel, Hike, and Activity on their specific dates.
  - Refined weather UI to show only High/Low temperatures in a clean, icon-free format for a professional look.
- **Extreme High/Low Logic**:
  - Refactored `TimelineScreen` and `SummaryScreen` to calculate daily Highs and Lows by aggregating all extreme values from all stops for that day.
- **Data Hardening**: Updated `WeatherDay` model to support `lat` and `lon` identification for accurate item-to-weather mapping.

- **Phase 46 (Per-Stop Weather)**:
    - **Granular Models**: Updated `WeatherDay` to include `lat/lon` metadata.
    - **Batch Fetching**: Refactored `WeatherScreen.tsx` to identify all unique stop coordinates and fetch/deduplicate multi-point forecasts.
    - **Aggregate Rendering**: `SummaryScreen` and `TimelineScreen` now use `Math.max/min` across all matching date-point sets to show true day extremes.
    - **Contextual UI**: Injected weather badges into `TimelineItem.tsx` header for relevant item types.

### Phase 45 (Refinement & Portability):
- **Note Rendering**: Specialized `TimelineItem.tsx` logic to elevate note titles to badges and auto-expand descriptions.
- **Routing Robustness**: Added signal-based cancellation and 10s timeouts to `fetchOSRMRoute` in `MapViewScreen.tsx`.
- **Export Logic**: Introduced `exportUtils.ts` using a specialized CSV blobs/download approach for cross-platform compatibility.
- **AI Diagnostics**: Added background debug logging for the AI Summary generator to track synthesis success rates.

### Phase 44 (Action UI Refinement & Accessibility)
- **FAB Contrast & Visibility**:
  - Repositioned the Left Action FAB on narrow screens (from `24px` to `16px` offset) to prevent overlap with itinerary card icons.
  - Enhanced FAB visibility with a 2px white-ring border and high-opacity drop shadows to ensure they stand out against tinted backgrounds.
- **Modal UI Harmonization**:
  - Restyled the "Add Note" modal action button with the signature `btn-glass-blue` aesthetic, ensuring consistent visual language across all interactive modals.
  - Standardized disabled states with reduced opacity and subtle borders for better accessibility.
- **Icon Standardization**:
  - Replaced the legacy emoji icon in the "Add Note" button with a sleek Lucide `StickyNote` SVG, unifying the menu's professional aesthetic.

### Phase 43 (v1.17.0): Appearance Personalization - Tinted Backgrounds
- **Dynamic Background Logic**:
  - Introduced a global `tintedBackgrounds` setting accessible via the Appearance menu in the sidebar.
  - When enabled, itinerary item cards in the timeline dynamically adopt their category-specific theme color as a subtle background tint (e.g., green for hikes, orange for hotels).
  - Maintains full glassmorphism compatibility using translucent alpha-channel overlays.

### Phase 42 (v1.16.0): Look & Feel Refresh - Updated Palette
- **Itinerary Semantic Coloring**:
  - Re-mapped `Hotel` items to **Orange** (`#FF9F0A`) for improved visual distinctness against standard activities.
  - Re-mapped `Hike` items to **iOS Green** (`#30D158`), adopting the energetic tone previously used for check-ins.
  - Transformed `Generic Activities` to a **Whitish-Grey** (`#EBEBF5 / rgba(255,255,255,0.05)`), creating a more refined and hierarchical timeline.
- **Cross-Component Consistency**:
  - Synchronized the new color schema across the **Timeline**, **Summary View**, **Interactive Map Markers**, and **Cost Tracker** categories.

### Phase 41 (v1.15.0): AllTrails AI Intelligence & Map Integration
- **Google Search Grounding**:
  - Leveraged `@google/genai` with Native Search capability to dynamically bypass AllTrails bot blocking (403 limits).
  - Explicit prompt instructions forcefully compute trail `duration` based on Naismith's relative flat math.
  - Automatically fetches the explicit Start Address string and trailing Geocoordinates (Latitude / Longitude) directly into the Itinerary object.
- **Hiking Context Autofill**:
  - Quick-Paste box instantly populates the Activity Title, Location Box, Map Coordinates, Elevation, Distance, and Duration parameters for a pristine experience.

### Phase 40 (v1.14.0): General Trip Notes & External Map Routing
- **General Notes Ecosystem**: 
  - Created a dedicated `TripNote` data module for overarching Trip Notes (packing lists, links, contacts) unattached to specific dates.
  - Developed the `NotesScreen` with native drag-and-drop reordering, interactive `.glass-card` styling, inline edit flows, and inner-scroll bounds for lengthy notes.
  - Implemented `<Linkified>` URL interception forcing standard URLs out to new tabs.
  - Embedded navigation tab access deep into the `GlobalControls` unified Nav menu.
- **Dynamic External Routing**: 
  - Integrated `handleOpenMap` directly into the `Timeline` header bars to map out individual days.
  - Scans and distills items down to viable driving coordinates (stripping logic anomalies like `flights` and consecutive duplicates).
  - Yields high-precision `google.com/maps/dir/` universal link requests equipped with sequential `waypoints`, resolving natively on iOS and web correctly.

### Phase 39 (v1.13.0): High-Performance Map & Standardized Notes
- **Advanced Map Routing**:
  - **Universal Air Paths**: All flight segments correctly draw dashed lines. Connected the terminal leg to land perfectly on the destination marker.
  - **Self-Updating Cache**: Introduced `routeCache` tied to resolved geocoordinates. This provides instant visibility toggling while automatically invalidating stale paths when airports are found.
  - **Clustered Path Connectivity**: Added a mandatory 2-point fallback to ensure tightness between clustered items (e.g., airport rental drop-offs) always draw a visual line instead of failing OSRM.
  - **Synchronized Map Ordering**: Map explicitly respects manual drag-and-drop `sortOrder` overrides from the Timeline, prioritizing it over chronological timestamps.
- **Precision Geocoding Engine**:
  - Automatically queries Nominatim for missing destination airports on terminal flights.
  - Restricted to `countrycodes=us` and prioritizes specific IATA string formatting + explicit destination city names to stop major hub hijacking (e.g., JFK).
  - Virtual Arrival markers (`🛬` and `🏁`) perfectly respect day visibility filtering.
- **Dynamic Map Bounding**:
  - The programmatic `FitBounds` logic explicitly excludes coordinates of virtual landing markers if their parent day is hidden, maintaining perfect zoom framing.
- **Note & Todo System Standardization**:
  - Uniform neutral-grey, timeless itinerary notes. Simplified editing pane removing dates and times for pure note functionality.
  - Added optional multi-line `notes` functionality directly to Checklist tasks (Todos) with expandable inline-edit forms.
- **UX & DND Polish**:
  - Implemented 'sticky' `handleDrop` zones in Timeline ensuring if the blue target line is active, the touch drop will perfectly execute, acting less 'picky'.
  - Tripled the 'top-of-day' drop zone height (`24px`) to guarantee easy prepending of items to the start of a day.
  - Handled horizontal overflow description text ensuring action buttons remain visible.

### Phase 38 (v1.12.0): Financial Overhaul & Glass UI Maturity
- **Unified Expense Categories**: Replaced the fragmented "itinerary vs manual" categorization with a specific, unified system (Flights, Dining, Lodging, etc.).
- **Live Category Summary**: Implemented a collapsible financial dashboard at the top of the Expenses screen showing Total/Paid/Remaining per category.
- **Glass-Morphism Unification**: Extended the premium glass aesthetics to all items in the Trip Expenses and ToDo views, ensuring full visual consistency.

### Phase 21 (v1.11.6): Stability & Premium Polish
- **Independent Event Reordering**: Introduced a decoupled sorting system for multi-day items (Hotels/Rentals).
- **Map Layout Recalibration**: Fixed split-screen centering by adding a `ResizeHandler` to trigger Leaflet's `invalidateSize()` during layout transitions.
- **Robust Date Parsing**: Resolved cross-browser "Invalid Date" issues by implementing a safer string-reconciliation helper for ISO dates.
- Replaced the emoji-based historical weather bargraph on the Summary page with the premium `BarChart3` icon.
- **Sidebar Ergonomics**: Reordered utility sections and added a collapsible Appearance manager.

### Phase 20 (v1.11.3): Trip Management & UI Polish
- **Centralized Admin**: Shifted Rename/Copy options to the Trip Selector and streamlined the Sidebar for purely navigation tasks.

## 📺 Phase 17: UX Hardening & Visual Synchronization (v1.11.0)
- **Parallel Routing Engine**: Overhauled Map path calculation to use parallel OSRM fetches with 6s timeouts and cancellation logic.
- **Desktop Scroll Fix**: Restored `overflow-y: auto` to the right-hand split-view panel for independent desktop scrolling.

## 📺 Phase 16: UI Polishing & Feature Hardening (v1.9.5)
- **Inline Trip Renaming**: Added renaming capabilities directly within the Sidebar with real-time Firestore synchronization.
- **Financial Parity**: Standardized expense visualization by removing dimming on paid items and perfecting the currency alignment.
- **Improved Todo Experience**: Fixed date input scaling and overhauled the touch-based reordering engine with tactile feedback.
- **Contextual Labels**: Summary view now displays 'PICKUP' and 'RETURN' for rental car segments for better itinerary clarity.
