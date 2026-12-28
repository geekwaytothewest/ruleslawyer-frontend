import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy - Geekway to the West",
};

// Public: linked from the footer and the badge registration form. Update the
// effective date whenever the policy changes.
//
// The policy describes categories of information, not individual fields. Update
// it for a new category of information (especially anything sensitive: health,
// accessibility needs, precise location, government ID, payment details), or a
// new purpose, audience, provider, tracking technology, or retention or deletion
// practice. A new field within an existing category doesn't need an update.
export default function PrivacyPage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-8">
      <h1>Privacy Policy</h1>
      <p><strong>Geekway to the West Convention App and Library System</strong></p>
      <p>Effective date: December 27, 2026</p>
      <p>This policy explains what personal information we keep when you attend a convention that uses this system or sign in at library.geekway.com, why we keep it, and who can see it. &quot;We&quot; means Geekway LLC, which runs Geekway to the West.</p>
      <p>It does not cover our website, geekway.com, which has its own <a href="https://geekway.com/pages/privacy" className="underline hover:text-gwgreen">privacy policy</a>. That page also covers photos and video at our events. Tabletop.Events, where you register, has its own privacy policy too.</p>
      <h2 className="pt-4">The short version</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>We use your information to run the convention: badges, game library checkouts, and Play & Win.</li>
        <li>We don&apos;t sell it, show ads, or use advertising or analytics trackers.</li>
        <li>Other attendees can find basic badge details, such as your badge name, badge number, and pronouns, when they add players to a Play & Win game. They can&apos;t look up your email address or legal name.</li>
        <li>We keep convention records indefinitely, and we don&apos;t currently offer deletion.</li>
        <li>To see or correct your information, email <a href="mailto:geekway@geekway.com" className="underline hover:text-gwgreen">geekway@geekway.com</a>.</li>
      </ul>
      <h2 className="pt-4">What we collect</h2>
      <h3 className="font-bold">Your registration</h3>
      <p>We import attendee information from Tabletop.Events, or staff enter it. You have an attendee record even if you never sign in to the app. It can include:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li><strong>Identity and contact details,</strong> such as your name, legal name, badge name, email address, and pronouns if you gave them</li>
        <li><strong>Badge and registration details,</strong> such as your badge type, badge identifiers, and items you bought with your badge</li>
        <li><strong>Convention status,</strong> such as check-in, badge printing, and prize eligibility</li>
      </ul>
      <p>We keep a separate record for each convention you attend. We don&apos;t store payment card details.</p>
      <h3 className="font-bold">Your account</h3>
      <p>If you sign in, we store basic account details, such as your name, email address, and sign-in ID, along with your linked badges and any staff or volunteer roles. Auth0 handles sign-in, so we don&apos;t store your password.</p>
      <h3 className="font-bold">Your games</h3>
      <p>We keep records of your library checkouts, Play & Win activity (such as games played, who you played with, ratings, and prize interest), and prizes you win. Someone else at your table may enter Play & Win information for you.</p>
      <h3 className="font-bold">Technical information</h3>
      <p>Our systems keep logs for troubleshooting and security. These can include IP addresses, browser details, and information about activity in the app, which may include names or badge numbers.</p>
      <h2 className="pt-4">How we use it</h2>
      <p>We use this information to:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>print, replace, and transfer badges, and check people in (we use your legal name to verify who is picking up a badge)</li>
        <li>provide the merchandise you ordered</li>
        <li>lend games and get them back</li>
        <li>run Play & Win, including drawing winners and labeling the games they won</li>
        <li>show you your own badges, checkouts, and plays</li>
        <li>understand how the library is used, and spot misuse such as holding several games at once</li>
        <li>keep the system secure and working</li>
      </ul>
      <h2 className="pt-4">Who can see it</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li><strong>Other attendees:</strong> People entering a Play & Win game can search for players by badge name or badge number. They can see basic badge details, such as badge name, number, and pronouns. People you played with can see that you were part of the game.</li>
        <li><strong>Staff and volunteers:</strong> What they see depends on their role. Convention administrators can see full attendee records, including legal names and email addresses. Library and Play & Win volunteers can see what they need for checkouts and plays.</li>
        <li><strong>People at the convention:</strong> Your badge shows your badge details. Labels on Play & Win prizes can show the winner&apos;s name.</li>
        <li><strong>Service providers:</strong> Amazon Web Services hosts the system and its database in the United States. Auth0 handles sign-in. Tabletop.Events provides registration data.</li>
      </ul>
      <p>We get game details from BoardGameGeek, but we don&apos;t send it your personal information.</p>
      <p>We may also share information if the law requires it, or when necessary to protect someone&apos;s safety.</p>
      <h2 className="pt-4">Cookies and browser storage</h2>
      <p>We use cookies and browser storage only to keep you signed in, remember your settings, and save unfinished entries. Auth0 also sets cookies when you sign in.</p>
      <h2 className="pt-4">How long we keep it</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li><strong>Attendee records, accounts, checkouts, plays, and prizes:</strong> we keep these indefinitely. We don&apos;t currently have a process for deleting them.</li>
        <li><strong>Logs and automated backups:</strong> we keep these for a limited time, generally no more than a few months.</li>
        <li><strong>Exported files,</strong> such as badge lists and prize results: we don&apos;t have a set deletion period.</li>
      </ul>
      <h2 className="pt-4">How we protect it</h2>
      <p>The database is encrypted, connections to the system are encrypted, and access depends on each person&apos;s role. No system is perfectly secure, but we work to protect your information and limit who can reach it.</p>
      <h2 className="pt-4">Your choices</h2>
      <p>Email <a href="mailto:geekway@geekway.com" className="underline hover:text-gwgreen">geekway@geekway.com</a> to:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>get a copy of the information we have about you</li>
        <li>correct it, including your badge name or pronouns</li>
        <li>ask questions or raise a concern</li>
      </ul>
      <p>We may need to confirm who you are first.</p>
      <p>We don&apos;t currently offer deletion of attendee records, accounts, or play history. If that changes, we&apos;ll update this policy. Depending on where you live, you may have legal rights over your information, and nothing here limits them.</p>
      <p>You don&apos;t have to create an account to attend. If you&apos;d rather not share your pronouns, choose &quot;Prefer Not to Say&quot; when you register. For questions about your badge name, legal name, or pronouns, you can also email <a href="mailto:reg@geekway.com" className="underline hover:text-gwgreen">reg@geekway.com</a>. For the records Tabletop.Events holds, contact them directly.</p>
      <h2 className="pt-4">Children</h2>
      <p>Children attend our conventions, and many need their own badge, so we keep attendee records for them too. These hold the same kinds of information as an adult&apos;s record, including a legal name. App accounts are for people 13 and older. Younger children don&apos;t need one: a parent or guardian can check out a game on their own badge and add the child as a player. If you&apos;re a parent or guardian and want to see or correct your child&apos;s information, email <a href="mailto:geekway@geekway.com" className="underline hover:text-gwgreen">geekway@geekway.com</a>.</p>
      <h2 className="pt-4">Changes to this policy</h2>
      <p>If we change this policy, we&apos;ll post the new version here and update the effective date. If a change significantly affects how we use your information, we&apos;ll make that clear in the app or by email.</p>
      <h2 className="pt-4">Contact</h2>
      <p>Geekway LLC<br /><a href="mailto:geekway@geekway.com" className="underline hover:text-gwgreen">geekway@geekway.com</a></p>
    </main>
  );
}
