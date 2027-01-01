import type { Metadata } from "next";
import { ArrowOut, Instagram, Sparkle } from "@/components/site/marks";
import { SiteFrame } from "@/components/site/site-frame";

export const metadata: Metadata = {
  title: "Gabi Barros Nails — Unhas criativas e autênticas",
  description:
    "Gabi Barros Nails — Alongamentos, unhas criativas e nail art à mão livre em Recife, Pernambuco.",
};

const SERVICES = [
  {
    photo: "gel",
    src: "/servico-aplicacao-gel.jpg",
    alt: "Aplicação em gel com unhas stiletto rosa",
    tag: "01 / APLICAÇÃO",
    title: "Aplicação em gel",
    text: "Extensor tips, no tamanho que você quiser.",
    href: "/agendar?servico=aplicacao",
  },
  {
    photo: "classic",
    src: "/servico-banho-de-gel.jpg",
    alt: "Banho de gel com unhas cinza em degradê",
    tag: "02 / BANHO DE GEL",
    title: "Banho de gel",
    text: "Brilho e resistência, no tamanho da sua unha.",
    href: "/agendar?servico=banho",
  },
  {
    photo: "art",
    src: "/servico-nail-art.jpg",
    alt: "Nail art à mão livre com desenhos coloridos",
    tag: "03 / NAIL ART",
    title: "Nail art à mão livre",
    text: "Do detalhe delicado à arte minuciosa.",
    href: "/agendar?servico=art",
  },
];

const GALLERY = [
  { photo: "gallery1", src: "/galeria1.png", alt: "Unhas cromadas com desenho em alto relevo" },
  { photo: "gallery2", src: "/galeria2.png", alt: "Unhas com pedras verdes, dourado e pérolas" },
  { photo: "gallery3", src: "/galeria3.png", alt: "Unhas vermelhas e prateadas com cruzes e arabescos" },
  { photo: "gallery4", src: "/galeria4.png", alt: "Unhas stiletto em rosa metálico com estrelas e cromado" },
];

export default function HomePage() {
  return (
    <SiteFrame>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">Seu novo studio favorito em Recife</p>
          <h1 id="hero-title">
            A vida é curta
            <br />
            demais para unhas
            <br />
            <em>sem graça.</em>
          </h1>
          <p className="intro">
            Dos clássicos às decorações mais ousadas, unhas criativas e autênticas que traduzem a sua
            personalidade. Porque suas unhas também são uma forma de expressão.
          </p>
          <div className="hero-actions">
            <a className="btn shadow" href="/agendar">
              Agende seu horário <ArrowOut />
            </a>
            <a
              className="btn btn-ig shadow"
              href="https://www.instagram.com/gabibarrosnails/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram da Gabi, @gabibarrosnails"
            >
              <Instagram />
              gabibarrosnails <ArrowOut />
            </a>
          </div>
        </div>

        <div className="collage">
          <div className="grid-paper" aria-hidden="true" />
          <img className="hero-photo" data-photo="hero" src="/home1.png" alt="Unhas stiletto pretas e rosa com flores e piercings" />
          <figure className="polaroid">
            <img data-photo="detail" src="/home2.png" alt="Unhas curtas com glitter rosa e arabescos dourados" />
            <figcaption>Tudo está nos detalhes.</figcaption>
          </figure>
          <span className="sparkle" aria-hidden="true">
            <Sparkle />
          </span>
          <span className="ring" aria-hidden="true" />
        </div>
      </section>

      <section id="services" className="services">
        <div className="wrap section-inner">
          <p className="eyebrow">O que fazemos de melhor</p>
          <h2>Encontre seu próximo set.</h2>
          <p className="section-intro">Um pouquinho de tudo para cada estilo, personalidade e ocasião.</p>
          <div className="service-grid">
            {SERVICES.map((service) => (
              <article className="service" key={service.photo}>
                <div className="service-photo">
                  <img data-photo={service.photo} src={service.src} alt={service.alt} />
                  <span className="photo-tag">{service.tag}</span>
                </div>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <a className="btn" href={service.href}>
                  Agendar serviço <ArrowOut />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="about wrap">
        <div className="about-visual">
          <img data-photo="artist" src="/gabi.png" alt="Gabi Barros com unhas decoradas de pérolas" />
          <div className="sticker">
            A<br />
            <strong>artista!</strong>
          </div>
        </div>
        <div>
          <p className="eyebrow">Por trás das garras</p>
          <h2>
            Ei, bê!
            <br />
            <em>Eu sou Gabi.</em>
          </h2>
          <p>
            Especialista em alongamentos e desenhos à mão livre. Amo transformar unhas em pequenas obras
            de arte.
          </p>
          <p>
            Acredito que cada set é uma oportunidade de expressar quem você é, sem precisar seguir
            padrões. Aqui, criatividade e autenticidade andam de mãos dadas.
          </p>
          <a className="text-link" href="/agendar">
            Bora criar algo incrível juntas? <ArrowOut />
          </a>
        </div>
      </section>

      <section id="gallery" className="gallery">
        <div className="wrap section-inner">
          <p className="eyebrow">Uma dose de inspiração</p>
          <h2>O diário de uma garruda.</h2>
          <div className="gallery-grid">
            {GALLERY.map((photo) => (
              <img key={photo.photo} data-photo={photo.photo} src={photo.src} alt={photo.alt} loading="lazy" />
            ))}
          </div>
        </div>
      </section>

      <section className="booking-cta">
        <div className="wrap">
          <p className="eyebrow">Suas próximas garras te esperam</p>
          <h2>
            Pronta para sua próxima <em>obsessão?</em>
          </h2>
          <a className="btn btn-pink" href="/agendar">
            Bora agendar? <ArrowOut />
          </a>
        </div>
      </section>
    </SiteFrame>
  );
}
