function navanimation() {
    var t1 = gsap.timeline()
    t1.from("nav h1, nav h4", {
        y: -30,
        opacity: 0,
        duration: 0.25,
        delay: 0.8,
        stagger: 0.15
    })
    t1.from(".center-part2", {
        x: -100,
        opacity: 0,
        duration: 0.6,

    })


}

navanimation()
var main = document.querySelector(".main")

var cursor = document.querySelector('.cursor')

main.addEventListener("mousemove", function (dets) {

    gsap.to(cursor, {
        x: dets.x,
        y: dets.y,
        duration: 1,
    })

})


gsap.registerPlugin(ScrollTrigger);

gsap.to("#hero-image", {
    scrollTrigger: {
        trigger: ".section2",
        start: "top 90%",
        end: "top 20%",
        scrub: true
    },
    rotate: 360,
    scale: 1.5,
    x: 200,
    y: -100,
    opacity: 0,
    ease: "power2.out"
});

gsap.to(".bg-full", {
    scrollTrigger: {
        trigger: ".section2",
        start: "top 90%",
        end: "top 20%",
        scrub: true
    },
    opacity: 1
});

gsap.to(".section2 h2", {
    scrollTrigger: {
        trigger: ".section2",
        start: "top 70%",
        end: "top 40%",
        toggleActions: "play none none reverse"
    },
    y: 0,
    opacity: 1,
    duration: 1.2,
    ease: "power2.out"
});

gsap.registerPlugin(ScrollTrigger);

ScrollTrigger.create({
    trigger: ".section2",
    start: "top 80%",
    onEnter: () => {
        breakthetext('.reveal-heading');

        gsap.from('.reveal-heading span', {
            y: 100,
            opacity: 0,
            duration: 1,
            stagger: 0.2,
            ease: "power2.out"
        });
    },
    once: true
});

function breakthetext(selector) {
    const head = document.querySelector(selector);
    const text = head.textContent;
    const chars = text.split("");
    let result = "";

    chars.forEach(char => {
        if (char === " ") {
            result += `<span>&nbsp;</span>`;
        } else {
            result += `<span>${char}</span>`;
        }
    });

    head.innerHTML = result;
}


