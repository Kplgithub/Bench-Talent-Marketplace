import './guarantee.css';
import Link from 'next/link';
import { GUARANTEE, GUARANTEE_TERMS } from '@benchhire/shared';
import { Icon } from './ui';

/** Full guarantee section with the steps and every condition. Used on How it works (anchor #guarantee). */
export function GuaranteeSection({ id = 'guarantee' }: { id?: string }) {
  return (
    <div className="gt" id={id}>
      <div>
        <div className="gt-badge"><b>{GUARANTEE.replyHours}h</b><span>Replacement guarantee<br />for {GUARANTEE.windowDays} days after every hire</span></div>
        <p className="gt-lead">Hire with confidence. If the developer you hired leaves, does not join or is not a fit, the company offers you a replacement within {GUARANTEE.replyHours} hours, and the replacement costs you no new hiring fee.</p>
        <ol className="gt-steps">
          <li><div><h3>Ask in the chat</h3><p>Within {GUARANTEE.windowDays} days of the hire, press &quot;Ask for a replacement&quot; and pick the reason.</p></div></li>
          <li><div><h3>Company offers a developer</h3><p>The company has {GUARANTEE.replyHours} hours to offer someone with similar skills. Their chat opens at once.</p></div></li>
          <li><div><h3>Hire without a new fee</h3><p>Interview and hire the replacement. There is no hiring fee for it.</p></div></li>
        </ol>
      </div>
      <div className="gt-terms">
        <h3><Icon name="shield" size={18} /> Conditions</h3>
        <ol>{GUARANTEE_TERMS.map((t) => <li key={t}>{t}</li>)}</ol>
      </div>
    </div>
  );
}

/** One-line reminder with a link to the full conditions. Used on the shortlist and in the hire popup. */
export function GuaranteeNote({ compact }: { compact?: boolean }) {
  return (
    <div className="gt-note" role="note">
      <Icon name="shield" size={18} />
      <span>
        <strong>{GUARANTEE.replyHours}-hour replacement guarantee</strong>
        {compact
          ? <>For {GUARANTEE.windowDays} days after the hire, with no new hiring fee. <Link href="/how-it-works#guarantee" target="_blank">Conditions</Link></>
          : <>Every developer you hire here is covered for {GUARANTEE.windowDays} days. If it does not work out, the company offers a replacement within {GUARANTEE.replyHours} hours and you pay no new hiring fee. <Link href="/how-it-works#guarantee">See the conditions</Link></>}
      </span>
    </div>
  );
}
