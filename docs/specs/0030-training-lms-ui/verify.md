# Verify: Training & LMS · spec 0030 · updated 2027-01-02

_Steps derived from spec 0030 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. The build was only checked against the mock API.
On the live API, use a test organisation: a publish tells real carers at once
and cannot be taken back._

## UI / manual

- [ ] Sign in with read access only → lists and pages open, but no Create, Edit,
      Publish, Archive, reminder or renewal shows, and `/training/courses/new`
      is refused → AC-1
- [ ] Open `/training/courses` → three figures, five courses to a page. Use a
      tab, a staff type and a search together → all three narrow the list, from
      page 1 → AC-2
- [ ] Add two videos and a reading, then move one with the keyboard → the order
      changes and focus stays on the button. Try an `http://` and a
      `javascript:` link → both are refused → AC-3
- [ ] Add a question with an empty option, two equal options, or no correct
      answer → each is explained and nothing is added → AC-4
- [ ] Save a draft with only a name → it saves. Press Create Course on an empty
      form → every problem shows beside its field → AC-5
- [ ] Choose "Does not expire", save a draft and open it again → it still reads
      "Does not expire". A course with 18 months keeps 18 months → AC-6
- [ ] Publish from the form and from the course page → a question names the
      staff types, the 30 days and the validity, and Cancel sends nothing → AC-7
- [ ] Add a staff type to an Active course and save → it asks first → AC-7
- [ ] Edit an Active course → one PUT with `publish: true`, and every material
      and question keeps its id → AC-8
- [ ] Archive a course → it asks first, then shows no Edit, Publish or Restore.
      Its edit address goes back to the course page → AC-9
- [ ] Open the same course in two tabs, save in one, then in the other → the
      second asks before saving over the first → AC-10
- [ ] Publish a draft in one tab while the other edits it → the other offers
      only Reload → AC-10
- [ ] Make a create answer 500, then press Save again with the same name → no
      second request until you answer the "already exists" question → AC-11
- [ ] Open `/training/matrix` → four figures, six carers to a page, and the
      tabs, staff type and search work together → AC-12
- [ ] Export with a tab, a staff type and a search set → the request carries all
      three and no page, and `training-matrix.csv` downloads → AC-13
- [ ] Open a carer → every course shows its status and the right date, and
      Export gives `training-record.csv` → AC-14
- [ ] Send a reminder with no channel or message → both are explained. Send a
      full one → it clears and the audit log updates → AC-15
- [ ] Start a renewal on an Expiring or Expired course → it asks first, then the
      course changes status. No other status offers it → AC-16
- [ ] Open a carer with no required courses, and an unknown course id → "No
      required courses" and never 0%, and the not found page → AC-17
- [ ] At 375 pixels wide, open all seven pages → nothing scrolls sideways and no
      name breaks in the middle of a word → AC-17

## Values to compare with the live API

- [ ] Course figures = `total`, `activeInMatrix`, `draft` in `/courses/summary`
- [ ] Course rows, pages, order and search matches = the server's answer
- [ ] Content chips = `contentTypes`, with `TEXT` as "Reading"
- [ ] Staff type filters = the active types in `/options/staff-types`
- [ ] Form staff types = the same list, plus an inactive type already saved
- [ ] Staff type chips = `staffTypes[].name`
- [ ] Material and question ids in the PUT = the ids in the GET, and a new one
      has no id
- [ ] `correctIndex` = the chosen option's place, counted from 0
- [ ] `publish` = `false` for Save as Draft, else `true`, and saving an Active
      course again changes nothing else (ASSUMED)
- [ ] Publish question = the staff types on screen, and 30 days
- [ ] Assigned carers and completion rate = `assignedCarers`, `completionRate`,
      where empty reads "No completions yet"
- [ ] Percentages arrive as 0 to 100, not 0 to 1 (ASSUMED)
- [ ] The edit check compares every `CourseInput` field and the status
- [ ] "Already archived by" = the newest `history` entry's `actorName`
- [ ] The lost create search finds the exact name, ignoring case
- [ ] Each material = its title, kind, minutes, and an https link or its text
- [ ] Content items = the number of `materials`
- [ ] Assessment = `passMark`, `maxAttempts`, `questions`
- [ ] Validity = `validityMonths`, where empty reads "Does not expire"
- [ ] Matrix figures = `overallCompliance`, `overdue`, `expiringSoon`,
      `requiredCourses`
- [ ] Card badges = `expiring` and `overdue` above 0, else `status`
- [ ] Card rate and courses = `compliancePercent`, `completed`, `required`
- [ ] A carer with no name reads "Name not recorded", and with no id has no link
- [ ] Transcript dates = `completedAt`, `expiresOn` or `dueOn` by status
- [ ] Days overdue = `dueOn` against today in Nigerian time
- [ ] Missing carer values read as the spec says, never 0
- [ ] The carer export matches the transcripts on the page
- [ ] The matrix export file is `training-matrix.csv`
- [ ] Audit logs = `event`, `actorName`, `at`, `note`, newest first

## Live API pass

- [ ] With a tenant login on a test organisation, try all 13 endpoints once, and
      get the spec's backend questions answered → AC-18

## Automated

- [ ] `npx vitest run features/training` passes
- [ ] `npx tsc --noEmit` prints nothing
- [ ] `node scripts/check-contrast.mjs` passes
