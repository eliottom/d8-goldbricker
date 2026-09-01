# Changelog

All notable changes to this project will be documented in this file.

## [1.7.0] - 2026-09-01

### Added

- Added a dedicated `/admin/login` page ported from the shadcnspace "login-01" block, with inlined Google and GitHub marks, a remember-this-device checkbox, and copy keys in all four languages.
- Added the shadcn Checkbox primitive and a `.theme-login01` palette scoped to the admin login route so the rest of the app keeps the project's neutral tokens.
- Added per-item delete buttons to the Page Builder header navigation list, wired to the existing section delete flow.

### Changed

- Moved the game setup menu inline into the Play section as a two-column layout, so the dialog now opens straight into the board instead of showing the menu a second time.
- Replaced the landing footer's Account column with a language list that switches locale in place.
- Reduced `Auth.tsx` to the member sign-in and registration flow now that the admin console has its own login page.
- Dropped the redundant card header from the game setup menu.

### Fixed

- Fixed the landing navigation items and the mobile hamburger menu being unclickable: the idle sync notification stayed mounted at `z-[60]` with `pointer-events-auto` and swallowed every click on the navbar beneath it.
- Fixed the Page Builder jumping to a different section after deleting a section other than the selected one.

### Removed

- Removed the language dropdown next to the footer theme toggle, superseded by the footer language list.
- Removed the dashboard call to action from the navbar for signed-in users.

## [1.6.0] - 2026-08-25

### Added

- Added Hero, Pieces, Tech Stack, FAQ, and Site Footer landing sections as standalone components, plus a shared `BoardMockup` that renders the opening position.
- Added the `stack` and `faq` sections to the landing section order, header navigation, and Page Builder, with copy keys in all four languages.
- Added a one-time migration that upgrades the legacy six-section landing order to the new default while leaving an administrator-customised order untouched.
- Added the shadcn Accordion and Navigation Menu primitives and a `--hero-sky` theme token with a vertical marquee keyframe.
- Added a Page Builder hint when Shiny Text overrides the hero title.
- Added no-cache image rebuilds through Apple's `container` builder for `./dev.sh rebuild`, since opossum drops `build.no_cache`.

### Changed

- Rebuilt the landing page as a composition of section components; `Landing.tsx` now only orders them.
- Redesigned the navbar as a fixed full-width bar with a desktop navigation menu and a sign-in or dashboard call to action.
- Reworked Feature Showcase into a bento grid, Credits into a paged carousel, and Project Info and Play into the new section rhythm.
- Moved the piece carousel out of `Landing.tsx` into the new Pieces section.
- Dropped retired landing copy keys on read so a stored override no longer fails validation and resets every site setting.

### Removed

- Removed the `footer-component-01` block in favour of `SiteFooter`.
- Removed the hero animal cloud and the ShapeGrid radial vignette.

## [1.5.1] - 2026-07-28

### Changed

- Moved the Page Builder implementation and its Landing Content, Project Info, and Credits editors from `pages/admin/` into `components/page-builder/`, leaving `pages/admin/PageBuilder.tsx` as a re-export.
- Moved `SidebarContentLayout` from `pages/admin/` to `components/layouts/` alongside `DashboardLayout`.

## [1.5.0] - 2026-07-20

### Added

- Added README-derived Jungle Chess and Python/NumPy learning-core entries to Project Info, including the four Conway-aligned concepts.
- Added percentage values, administrator editing, and a one-time legacy-database backfill for Project Info records.
- Added a Cloudflared Web service on port `8003`, with the Docker frontend exposed on port `8004`.

### Changed

- Redesigned Project Info as a dense responsive skills grid with Lucide SVG icons and reduced-motion-aware React Bits stagger effects.
- Replaced the navbar tiger mark with the footer PawPrint logo and converted footer language and theme controls to accessible icon-only controls.
- Simplified the Page Builder Project Info copy editor and removed the Header menu block from general Settings.

### Removed

- Removed the footer navigation menu.
- Removed drop shadows from landing-page Credits cards.

## [1.4.0] - 2026-07-20

### Added

- Added a unified Page Builder at `/admin/page-builder` with sidebar navigation, drag-and-drop landing-section ordering, section removal, and integrated content editors.
- Added persisted multilingual header navigation with administrator-managed labels, visibility, and independent drag-and-drop ordering.
- Added responsive Shadcn-inspired Hero, Pieces, Play, Credits, and Footer presentations with reduced-motion-aware entrance effects.

### Changed

- Made the public header and footer navigation consume the current visible Page Builder sections instead of hardcoded menu entries.
- Opened active games in a near-fullscreen dashboard dialog while preserving the embedded landing-page launcher.
- Reused the Page Builder sidebar layout for Settings and redirected the legacy `/admin/landing-layout` route to `/admin/page-builder`.

### Removed

- Removed language selectors from the game setup and in-game HUD.
- Removed the superseded Landing Layout, Credits section, and alternate Hero component implementations.

## [1.3.0] - 2026-07-20

### Added

- Added a configurable Project Info section with asynchronous loading, tabbed content, and administrator CRUD.
- Added persisted landing-page copy, application titles, Shiny Text settings, and drag-and-drop section ordering in the integrated Landing Layout editor.
- Added a global top-centered notification popup for sync status, administrator actions, game hints, and connection errors.
- Added a responsive feature showcase and retained the alternate `Hero01` component for future use.

### Changed

- Combined user and administrator management under `/admin/users`, and moved settings to the anchored `/admin/setting` page with redirects from legacy routes.
- Replaced footer customization popups with inline language and theme toggle groups.
- Kept the animated background on the public frontend while using a static administrator dashboard without the Play shortcut.
- Updated native development startup to select available backend and frontend ports automatically.

### Removed

- Removed the legacy inline alert banners after consolidating feedback into the global notification component.

## [1.2.0] - 2026-07-17

### Added

- Added integrated Play and Credits sections to the landing page.
- Added public developer credits and administrator-managed developer CRUD with validated profile URLs.
- Added React Bits-style Shiny Text and scroll-reveal typography with reduced-motion support.
- Added shadcn Alert feedback for administrator create, update, delete, plan, and game-effect actions.
- Added an upward footer language panel with search and a two-column language directory.

### Changed

- Simplified the global navigation and hid it across administrator routes.
- Replaced the footer theme label with an icon-only SVG control.
- Kept the Shape Grid static while idle and animated it while scrolling in either direction.

### Removed

- Removed the standalone `/play` route and embedded the game directly in the landing page.
- Removed the Help, language, and theme controls from the global navigation.

## [1.1.1] - 2026-07-17

### Changed

- Replaced the Language Switch globe with the Lucide Languages icon.
- Kept the Shape Grid visible as a static background while idle or scrolling upward, and animated it only during downward scrolling.
- Paused the Shape Grid animation loop while static, including for reduced-motion users.

## [1.1.0] - 2026-07-17

### Added

- Added dedicated administrator sign-in, environment-based initial admin seeding, and protected admin account CRUD.
- Added configurable capture cut-ins for 2D and 3D games, including admin-managed timing and localized event text.
- Added a React Bits Shape Grid system background with admin controls for enablement, shape, direction, speed, size, color, and opacity.

### Changed

- Triggered the system background animation only while the page is scrolling downward, avoiding an idle canvas animation.
- Split public and admin route trees, including the dedicated `/admin/login` flow and administrator management page.
- Refined the landing page, navigation, theme toggle, language switcher, responsive layouts, and game feedback interactions.
- Paused board input and local AI turns while capture cut-ins are active, with reduced-motion behavior preserved.

### Security

- Prevented administrators from deleting their own account or the final remaining administrator.

## [1.0.1] - 2026-07-16

### Added

- Added official shadcn Alert, Field, Separator, Sheet, Toggle, and Toggle Group primitives.
- Added responsive desktop and mobile navigation built with shadcn components.

### Changed

- Redesigned the landing page to match the Shadcnblocks integrations layout while preserving Jungle Clash content and routes.
- Rebuilt the `/play` menu, board shell, HUD, view controls, status feedback, and result dialog with shadcn and Tailwind CSS.
- Improved board keyboard accessibility, touch targets, responsive sizing, and light/dark theme support.

### Removed

- Removed the legacy handwritten `/play` stylesheet and Growth Hero implementation.
- Removed the standalone `play.html` client, FastAPI route, Docker copy step, and documentation references.
