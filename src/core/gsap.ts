/** Single place where GSAP plugins are registered and shared eases are defined. */
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

// "cine": slow in, slow out — for curtains, masks and big moves
CustomEase.create('cine', '0.7,0,0.2,1');
// "cine-out": fast start, long soft landing — for reveals
CustomEase.create('cine-out', '0.16,1,0.3,1');

gsap.defaults({ ease: 'cine-out', duration: 1 });
// mobile address bars resizing the viewport must not re-layout every pin
ScrollTrigger.config({ ignoreMobileResize: true });

export { CustomEase, gsap, ScrollTrigger, SplitText };
