# No Vacancy

A portrait-first motel game. Open `play.html` directly or copy just that file to a phone
and open it in a browser. It contains the game, including its art. The game saves
separate motels per browser and origin when local storage is available. The
original Sunset Palms save is retained. Open **Books → Your motels → Build my
own motel** to create a blank lot without resetting your other motel.

For development, serve this folder as static files and open `index.html`.
Run `node pack.mjs` to refresh the offline copy after changing the source.
Open `reference/index.html` to see the ten illustrated design studies.
The [art council review](reference/council/index.html) compares phone captures
and lists the proposed palette and legibility changes.

For the original six-room motel, press Start to open the motel. The owner automatically covers front desk,
housekeeping, laundry and maintenance. Open Team and tap a person to edit their
standing roles or take them off duty. The owner can cover four roles, Maya two,
and Leo and Jo one each. Tap another role to switch a single-role worker.
Each enabled role has a Low, Normal or High priority for that person. Front desk
starts High and other roles start Normal, including in older saves. Available
staff take higher priorities first. At equal priority specialists get first pick
and the owner fills gaps. Going off duty keeps the roles and priorities.

If a guest can check in and nobody is free to serve them, a worker with higher
front desk priority can pause other work and walk back to reception. The unfinished
job keeps its progress for the next eligible worker. Other role changes apply
after the current job. Breaks can wait or pause for uncovered check-ins and
the work needed to make a room ready. Staff take the remaining time later.

With multiple floors, housekeeping and maintenance can each cover all floors
or one selected floor. Lobby spills need ground-floor housekeeping. Team lists
coverage gaps. Jobs shows waiting and active work, who covers it and where it is.
Tap the laundry to inspect stock. Each turnover reserves one of three spare
linen sets. Laundry workers wash used sets in batches. A linen cart saves a pickup
trip, and linen shelves add three more sets. A shortage still pauses room cleaning.
At eight rooms a second housekeeper and a laundry attendant become available;
at ten rooms a night clerk joins the candidate list. More rooms cost more to operate.
Public-area cleaning and lighting maintenance run after 22:00; use the Team
coverage note to check whether a Late or Night shift covers them.

Older saves retain active work, off-duty status and specific role choices.
Manual and all-job settings become the worker's default roles. Queued individual
orders return to the shared job board for automatic dispatch.

Tap a room, guest, facility or worker to inspect it. Drag to pan and pinch, scroll or use
the − and + buttons to zoom. The crosshair fits the whole lot, including the three
dashed expansion plots. Tap a plot to see the price. Space pauses. Menus stop the clock.

Tap the floor button at top left to switch levels or open another floor. The red
badge counts jobs with no role coverage on other floors. You can also tap the stairs or use
Page Up and Page Down. Job and team details have shortcuts to the right location.
All levels run together. Guests and staff use the stairs to reach the upper rooms
and come back down for reception, laundry, snacks and the pool.

Tap Build to edit the current floor on the map. The clock stops while the draft is
open. Pinch or use two fingers to move the map, or select Pan for one finger.
Fit shows the whole lot. Tap a room and choose Edit on map for a closer view.
Upgrades has floor expansions, preset wings, amenities and a switch to pause
new bookings while existing guests finish their stays.

- Drag along an edge to build a wall. Tap a wall to add a door. Remove takes
  out a wall segment or an item. Drag it to remove a longer wall. Bulldoze
  clears floors, furniture, walls and zones in a rectangle. Undo and redo
  work until you apply the remodel.
- Choose **Entrance** on 1F. Drag the existing sign to move it or tap an
  exterior lobby or corridor tile to add another entrance for $25. Each
  entrance needs an outdoor path to the street and a public route to the desk.
  Arrivals use different entrances and join the queue when they reach
  reception. Departures take the shortest way out.
- Choose **Stairs** on any floor. Dots mark public tiles with room for a
  landing on every level. Tap a dot to add a staircase or drag an existing
  staircase to move it across all floors. The first is free and each extra
  costs $90. If you haven't picked a spot, opening 2F places the first one.
  Staff and guests use the shortest available route between floors.
  Tap a sign with **Remove** to delete it. Keep at least one entrance and,
  in a multi-storey hotel, one staircase.
- Under Zones, tap inside a closed outline or drag across tiles to paint.
  Room designates guest space. Include its bathroom. Adjacent guest tiles
  separated by a solid wall belong to different rooms. Knock through the
  wall or connect them with an internal door to join them. Lobby and Corridor
  are shared walking space. Pools block walking. Unzone keeps the flooring.
- A bookable room needs 12 or more tiles, a double bed, toilet, shower and
  an entrance door onto a connected public path. A single bed upgrades it to
  Family. A desk, chair and lamp in at least 24 tiles make a Deluxe room
  without the single. A plant adds $3 per night and six carpet squares add $5.
  Cleaning takes 20 minutes plus one per tile before staff bonuses.
- Use Items or Services to place furnishings, tap an item to rotate it or
  drag to move it. Ground-floor reception, laundry and snacks must be
  accessible from every street entrance. Keep stairs connected on
  every floor. Use Finish to lay oak, tile or carpet.
- Review shows the cost after reusing the value of materials within this
  remodel. There is no cash refund. Apply confirms the floor and any shared stairs.
  Unfinished rooms stay off the market. A displaced party needs another
  ready room on the same floor. Reloading discards an unconfirmed draft.

Room choice is automatic: short stays pay a discounted base, families prefer
extra beds, business guests prefer deluxe, and guests only pay what fits their
budget. Room mix, amenities and expansion influence tomorrow’s demand; missed
bookings are split into full, too expensive and waiting too long in Books.
Room cards estimate laundry travel; shared walls can let late parties disturb
sleeping guests. Guests visit the bathroom, food station and pool as part of the
stay. Food/drinks have supply costs, and the next shift’s utilities reflect
capacity. The Build review shows expected grades, full-occupancy room revenue
and total base cleaning minutes before you commit (not a revenue guarantee).

The first goal is a profitable 08:00 to 08:00 shift with the owner off duty
throughout. You can keep playing or switch motels in Books. For a short enjoyment
test, check the Rooms forecast, remodel a standard room to Family (add a single
bed) or Deluxe (desk, chair and lamp), then compare the results in Books. Once
the owner is replaceable, expand, change role/shift coverage and see if useful
planning decisions remain. The first prototype models a single reception,
laundry and snack/café station; fully configurable restaurant/kitchen service,
larger resorts and more complex guest amenities remain later progression.

- site.js builds room zones, services, corridors and walking routes.

- sim.js owns the floor plan, bookings, work and accounts. One tick is one motel
  minute. Positions are in plan units from the upper left, with positive y down.
  Room numbers and stable party, job and staff IDs identify the targets of orders.
- plan.js owns floor grids, pricing, furniture footprints and route validation.
- editor.js handles designer gestures, drafts, undo, redo and previews.
- art.js draws the building and people on a 2D canvas using the simulation's layout.
- main.js handles the clock, touch camera, inspection sheets, orders and local saves.


## Build from scratch and word of mouth

A new lot starts with only a street approach, $760, the owner and basic linen.
Build on the map while the clock is stopped. In **Starters**, choose Reception
or Guest room, then tap a vacant cell for the top-left corner. Each stamp has
a normal public entrance path and is a draft until Review → Apply. The shells
are editable with the existing freeform tools. Place one bookable room and
one separate enclosed, reachable reception with a front desk. You do not need
a manager room, restaurant, pool, laundry fixture or second guest room.
The opening checklist identifies missing requirements. Deliberately open when
ready; before then there are construction costs but no operating charges.
Linen can be exchanged offsite at reception (extra time and $4 per set).
Food income requires an actual food station, and absent optional amenities are
not silently simulated. A small motel starts with lower daily overhead.

The star in the map bar opens **Reviews**. Actual guest stays, no-vacancy
enquiries and long-wait enquiries have distinct causes. A price-shopping
guest does not leave a fake review. Full enquiries have lighter weight and
at most two affect the public score each shift; all are visible in operational
loss counts and the recent feed. The bounded recent review window lets a
motel recover. Positive completed stays grow word of mouth and influence
tomorrow's enquiries, while the local street, niche room mix and ads are
reported separately. Adding a bare room alone does not grow demand. The
current shift's schedule is locked; the tomorrow forecast responds to new
feedback. Watch whether demand outstrips ready rooms and expand or improve
service accordingly.

The old Sunset Palms snapshot stays intact in its own save slot. Books →
Your motels lets you switch without resetting either motel. New games, including
unopened lots, stay independent, and storage errors are reported rather than
silently overwriting another motel.


## Night residents

The nine encounters from Night Maintenance can move into the motel. The first
arrives on the second evening and another every three days, one more than half
the number of guest rooms at most. Older saves get them too. The ghost in the
map bar opens the **Night book**.

Each resident chooses its home from the layout: the longest pipe run, the
roomiest or smallest guest room, an empty ready room, the stairs, the longest
corridor, the pool or the laundry. **Build → Lures** has furniture that moves a
resident to a place you prefer. Shared walls and nearby doors decide which
guests notice.

Read the old caretaker's note and choose one of three house rules. Whoever has
the **Night rounds** role carries it out every evening after 21:00. A wrong rule
frightens the guests nearby and the worker, and is crossed out. The right one
holds from then on. Arne, a night caretaker, can be hired once someone has moved in.

The needle is the balance. Containment pushes it up and at the top the resident
breaks loose across its floor. A performance brings it down, and a resident that
performs too often becomes bold enough to roam the floor. Choose Never, For ghost
tourists or Every night. Shows for tourists pause while the needle is low.

Sightings build ghost fame, which brings ghost tourists and discourages
families. Tourists pay $35 extra for a room near a performing resident and $16
for the photo. Ordinary guests lose a star, and two frights in one stay send
them home with half their money. Fame fades without sightings. You can also salt
the doorsteps to stop new arrivals, or lay a calm resident to rest for $200.

| Resident | Work order | What decides its home |
| --- | --- | --- |
| The knocking pipes | 512 | Guest room farthest from the laundry, or a stopcock |
| The wardrobe | 406 | Roomiest guest room, or a wardrobe |
| The woman on the ceiling | B1 | Pool, then laundry, or a tin pail |
| The girl in the yellow coat | L1 | Stairs or entrance, or a toy top. She calms the others |
| The laundry visitor | LB | Laundry. Two lamps within four tiles keep it out |
| The smiling reflection | 312 | Shower in view of the bed, then the finest room, or a mirror |
| The second walker | C4 | A long corridor. A camera halves the round |
| The thing in the fan | 617 | Smallest guest room, or an old fan. Thyme lasts three nights |
| The tenant who never checked in | 409 | Any empty ready room. A full motel turns it away |

night.js holds the residents, their homes, the needle and the nightly events.
sim.js passes it the few motel functions it needs.
