import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Global defaults — premium feel
gsap.defaults({
  duration: 0.8,
  ease: 'power3.out',
});

const mm = gsap.matchMedia();

mm.add(
  {
    isDesktop: '(min-width: 768px)',
    isMobile: '(max-width: 767px)',
    reduceMotion: '(prefers-reduced-motion: reduce)',
  },
  (context) => {
    const { isDesktop, reduceMotion } = context.conditions!;

    // If user prefers reduced motion, reveal everything and bail
    if (reduceMotion) {
      gsap.set('.gs-reveal', { opacity: 1, y: 0 });
      return;
    }

    // ─────────────────────────────────────
    // HERO — SplitText + staggered reveal
    // ─────────────────────────────────────
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) {
      const split = SplitText.create(heroTitle, {
        type: 'chars, words',
        charsClass: 'hero-char',
      });

      const heroTl = gsap.timeline({
        defaults: { ease: 'power3.out' },
      });

      // Reset hero title to visible (it has gs-reveal class)
      gsap.set(heroTitle, { opacity: 1, y: 0 });

      heroTl
        .from(split.chars, {
          opacity: 0,
          y: 40,
          rotationX: -20,
          stagger: 0.03,
          duration: 0.7,
        })
        .from(
          '#hero .label',
          { opacity: 0, y: 20, duration: 0.5 },
          '<0.1'
        )
        .from(
          '#hero .subtitle',
          { opacity: 0, y: 20, duration: 0.5 },
          '<0.15'
        )
        .from(
          '#hero p:not(.subtitle):not(.label)',
          { opacity: 0, y: 20, duration: 0.5 },
          '<0.1'
        )
        .from(
          '#hero a',
          { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 },
          '<0.1'
        )
        .from(
          '#hero .photo-placeholder',
          {
            opacity: 0,
            scale: 0.9,
            duration: 1,
            ease: 'power2.out',
          },
          0.2
        )
        .from(
          '#hero .photo-placeholder ~ div',
          {
            opacity: 0,
            y: 20,
            scale: 0.95,
            stagger: 0.15,
            duration: 0.6,
          },
          0.6
        );
    }

    // ─────────────────────────────────────
    // SCROLL REVEALS — batch all .gs-reveal
    // (excluding hero ones already animated)
    // ─────────────────────────────────────
    const revealElements = gsap.utils.toArray<HTMLElement>(
      '.gs-reveal:not(#hero .gs-reveal)'
    );

    if (revealElements.length > 0) {
      ScrollTrigger.batch(revealElements, {
        onEnter: (elements) => {
          gsap.to(elements, {
            opacity: 1,
            y: 0,
            stagger: 0.08,
            duration: 0.7,
            ease: 'power3.out',
            overwrite: true,
          });
        },
        start: 'top 85%',
        once: true,
      });
    }

    // ─────────────────────────────────────
    // NAV — shrink on scroll
    // ─────────────────────────────────────
    const nav = document.getElementById('main-nav');
    if (nav) {
      ScrollTrigger.create({
        trigger: document.body,
        start: 'top -80',
        onEnter: () => nav.classList.add('scrolled'),
        onLeaveBack: () => nav.classList.remove('scrolled'),
      });
    }

    // ─────────────────────────────────────
    // PARALLAX — About photo
    // ─────────────────────────────────────
    if (isDesktop) {
      const aboutPhoto = document.querySelector(
        '#sobre-mi .photo-placeholder'
      );
      if (aboutPhoto) {
        gsap.to(aboutPhoto, {
          y: -40,
          ease: 'none',
          scrollTrigger: {
            trigger: '#sobre-mi',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.5,
          },
        });
      }
    }

    // ─────────────────────────────────────
    // COVERAGE — Barrio badges stagger
    // ─────────────────────────────────────
    const barrioBadges = gsap.utils.toArray<HTMLElement>(
      '#zona .gs-reveal'
    );
    if (barrioBadges.length > 0) {
      ScrollTrigger.batch(barrioBadges, {
        onEnter: (elements) => {
          gsap.to(elements, {
            opacity: 1,
            y: 0,
            stagger: 0.04,
            duration: 0.5,
            ease: 'back.out(1.4)',
            overwrite: true,
          });
        },
        start: 'top 88%',
        once: true,
      });
    }
  }
);
