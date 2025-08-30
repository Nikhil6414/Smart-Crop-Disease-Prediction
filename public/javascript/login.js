var t1 = gsap.timeline()
function navanimation() {
    t1.from("nav h1, nav h4,nav button", {
        y: -30,
        opacity: 0,
        stagger: 0.4,
        duration: 0.5,
        delay: 0.5,


    })
}
navanimation();
