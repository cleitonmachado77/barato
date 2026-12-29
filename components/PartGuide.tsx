import { PART_GUIDES, SAFE_BUY_TIPS } from "@/lib/partGuides";
import type { PartId } from "@/lib/types";

export function PartGuide({ part }: { part: PartId }) {
  const guide = PART_GUIDES[part];

  return (
    <section id="guia" className="wrap part-guide" aria-labelledby="part-guide-title">
      <article className="guide-body">
        <p className="panel-kicker">Guia de compra</p>
        <h2 id="part-guide-title">{guide.title}</h2>
        <p className="guide-lead">{guide.lead}</p>

        <div className="guide-grid">
          {guide.sections.map((section) => (
            <div key={section.title} className="guide-section">
              <h3>{section.title}</h3>
              {section.paragraphs?.map((text) => <p key={text}>{text}</p>)}
              {section.items && (
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {section.after && <p>{section.after}</p>}
            </div>
          ))}

          <div className="guide-section">
            <h3>Dicas para comprar com segurança</h3>
            <ul>
              {SAFE_BUY_TIPS.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>

          <div className="guide-section">
            <h3>Perguntas frequentes</h3>
            {guide.faq.map((item) => (
              <div key={item.q} className="guide-faq">
                <h4>{item.q}</h4>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </article>
    </section>
  );
}
