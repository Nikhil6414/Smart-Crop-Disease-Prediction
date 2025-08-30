document.querySelectorAll('.img').forEach((card) => {
    card.addEventListener('mouseenter', () => {
        gsap.to(card, {
            scale: 1.5,
            duration: 0.4,
            ease: "power3.out"
        });
    });

    card.addEventListener('mouseleave', () => {
        gsap.to(card, {
            scale: 0.9,
            duration: 0.5,
            ease: "power3.inOut"
        });
    });
});
var t1 = gsap.timeline()
function navanimation() {
    t1.from("nav h1, nav h4", {
        y: -30,
        opacity: 0,
        stagger: 0.8,
        duration: 0.8,
        delay: 0.5,


    })
}
navanimation();
function aboutus() {
    var t2 = gsap.timeline()
    t2.from(".heading h2", {
        x: -100,
        opacity: 0,
        delay: 1.8,
        duration: 0.5,
        ease: "bounce.out"

    })
}
aboutus();


gsap.from(".img", {
    opacity: 0,
    scale: 0.8,
    stagger: 0.8,
    duration: 0.6,
    ease: "power2.out"
});
