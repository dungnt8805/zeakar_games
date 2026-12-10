import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PPLiveInit } from '@/components/pp/PPLiveInit';
import { SiteHeader } from '@/components/site/SiteHeader';
import { siteMetadata } from '@/site/seo';
import '@/site/styles/admin.css';

// Petit Planet admin (admin/petit-planet.astro): redemption codes (with the pending queue from players and the code
// bot), the bot's source pages, and reported Greenmarket / Glenn's Goods listings. English only, never indexed;
// access is checked by the API (verified players listed in ADMIN_EMAILS). Behaviour: site/client/pp-admin.ts.

export const dynamic = 'force-static';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/petit-planet'>): Promise<Metadata> {
	const { lang } = await params;
	if (lang !== 'en') return {};
	return siteMetadata({
		lang: 'en', path: '/admin/petit-planet/', title: 'Petit Planet admin', description: 'Petit Planet codes and market moderation.',
		robots: { index: false, follow: false },
	});
}

export default async function AdminPage({ params }: PageProps<'/[lang]/admin/petit-planet'>) {
	if ((await params).lang !== 'en') notFound();
	return (
		<>
			<SiteHeader lang="en" path="/admin/petit-planet/" />
			<main id="main-content" className="ppa" tabIndex={-1}>
				<header className="ppa-head">
					<h1>Petit Planet admin</h1>
					<button type="button" className="ppa-btn" id="ppa-scan" hidden>Scan sources now</button>
				</header>
				<p className="ppa-msg" id="ppa-msg" role="status"></p>

				<div id="ppa-gate" className="ppa-card" hidden>
					<p id="ppa-gate-text"></p>
					<button type="button" className="ppa-btn" id="ppa-signin" hidden>Sign in</button>
				</div>

				<div id="ppa-app" hidden>
					<nav className="ppa-tabs" role="tablist">
						<button type="button" role="tab" data-tab="codes" aria-selected="true">Codes</button>
						<button type="button" role="tab" data-tab="sources" aria-selected="false">Sources</button>
						<button type="button" role="tab" data-tab="planets" aria-selected="false">Reported planets</button>
					</nav>

					<section data-panel="codes">
						<form id="ppa-code-form" className="ppa-card ppa-form" noValidate>
							<h2 id="ppa-form-title">Add a code</h2>
							<input type="hidden" name="original" />
							<label>Code <input name="code" required maxLength={20} autoComplete="off" spellCheck={false} /></label>
							<label>Status
								<select name="status" defaultValue="active"><option value="active">active</option><option value="pending">pending</option><option value="expired">expired</option><option value="rejected">rejected</option></select>
							</label>
							<fieldset>
								<legend>Rewards</legend>
								<div id="ppa-rewards"></div>
								<div className="ppa-row"><input id="ppa-reward-pick" list="ppa-reward-list" placeholder="Search an item…" /><input id="ppa-reward-qty" type="number" min="1" defaultValue="1" aria-label="Quantity" /><button type="button" className="ppa-btn ppa-2" id="ppa-reward-add">Add</button></div>
								<datalist id="ppa-reward-list"></datalist>
							</fieldset>
							<label>Ends (UTC+8, empty = no end date) <input name="ends" type="datetime-local" /></label>
							<label>Note <input name="note" maxLength={200} /></label>
							<div className="ppa-row"><button type="submit" className="ppa-btn">Save</button><button type="button" className="ppa-btn ppa-2" id="ppa-form-reset">Clear</button></div>
						</form>
						<div className="ppa-card">
							<h2>Codes</h2>
							<div className="ppa-scroll"><table className="ppa-table"><thead><tr><th>Code</th><th>Status</th><th>Rewards</th><th>Ends</th><th>👍 / 👎</th><th>Source</th><th></th></tr></thead><tbody id="ppa-codes"></tbody></table></div>
						</div>
					</section>

					<section data-panel="sources" hidden>
						<form id="ppa-source-form" className="ppa-card ppa-row" noValidate>
							<input name="url" type="url" required placeholder="https://… page that lists codes" />
							<input name="label" placeholder="Label" />
							<button type="submit" className="ppa-btn">Add source</button>
						</form>
						<div className="ppa-card">
							<p className="ppa-note">The bot reads these pages every 30 minutes. gameta.gg codes pages are parsed exactly; other pages use Claude when ANTHROPIC_API_KEY is set, otherwise any upper-case token with letters and digits. Everything it finds waits in the pending queue.</p>
							<div className="ppa-scroll"><table className="ppa-table"><thead><tr><th>URL</th><th>Label</th><th>Last checked</th><th>Last error</th><th></th></tr></thead><tbody id="ppa-sources"></tbody></table></div>
						</div>
					</section>

					<section data-panel="planets" hidden>
						<div className="ppa-card">
							<p className="ppa-note">Listings with 3 or more reports are hidden from players until you clear them.</p>
							<div className="ppa-scroll"><table className="ppa-table"><thead><tr><th>Server</th><th>Star Code</th><th>Name</th><th>Reports</th><th>Shared</th><th></th></tr></thead><tbody id="ppa-planets"></tbody></table></div>
						</div>
					</section>
				</div>
			</main>
			<PPLiveInit kind="admin" />
		</>
	);
}
