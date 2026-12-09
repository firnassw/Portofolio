import { initAboutPage } from "./about";
import { initContactForm } from "./contact";
import { initFooterEffects } from "./footer-webgl";
import { initGhosts } from "./ghosts";
import { initHero } from "./hero";
import { initNav } from "./nav";
import { initProjectDetail } from "./project-detail";
import { initOutroMarquee, initScrollSections, initWorkFilter } from "./scroll-sections";
import { initSmoothScroll } from "./smooth-scroll";
import { initFeaturedShowcase, initWorkSection } from "./work-preview";

const scrollCtrl = initScrollSections();

initSmoothScroll(scrollCtrl.syncAnimationsNow);
initNav(scrollCtrl.updateScrollAnimations);
initGhosts();
initWorkFilter(scrollCtrl.updateScrollAnimations);
initOutroMarquee();
initHero();
initFeaturedShowcase();
initAboutPage();
initWorkSection();
initProjectDetail();
scrollCtrl.layoutProcessMap();
scrollCtrl.updateScrollAnimations();
initFooterEffects();
initContactForm();
