function page1animation() {
    var tl = gsap.timeline()
    tl.from("nav h1,nav h4,nav button", {
        y: -30,
        opacity: 0,
        duration: 0.25,
        delay: 0.8,
        stagger: 0.15
    })
    tl.from(".center-part1 h1", {
        x: -100,
        opacity: 0,
        duration: 0.4
    })
    tl.from(".center-part1 p", {
        x: -50,
        opacity: 0,
        duration: 0.2
    })
    tl.from(".center-part2 img", {
        y: 400,
        opacity: 0,
        duration: 0.5
    }, "-=0.8")
}
page1animation()
function page2animation() {
    var tl2 = gsap.timeline({
        scrollTrigger: {
            trigger: ".section2",
            scroller: "body",
            start: "top 50%",
            end: "top 0",
            scrub: 0.6,

        }
    })
    tl2.from(".services", {
        x: -100,
        opacity: 0,
        duration: 0.5,
    })
    tl2.from(".elem.line1.left", {
        x: -300,
        opacity: 0,
        duration: 1,
    }, "anim1")
    tl2.from(".elem.line1.right", {
        x: 300,
        opacity: 0,
        duration: 1,
    }, "anim1")
    tl2.from(".elem.line2.left", {
        x: -500,
        opacity: 0,
        duration: 1,
    }, "anim2")
    tl2.from(".elem.line2.right", {
        x: 300,
        opacity: 0,
        duration: 1,
    }, "anim2")
}
page2animation()
var main = document.querySelector(".main")

var cursor = document.querySelector('.cursor')

main.addEventListener("mousemove", function (dets) {

    gsap.to(cursor, {
        x: dets.x,
        y: dets.y,
        duration: 1,
    })

})
var footer = document.querySelector("footer");
footer.addEventListener("mousemove", function () {
    cursor.classList.add('white-cursor')

})
footer.addEventListener("mouseleave", function () {
    cursor.classList.remove('white-cursor')

})
function marqueeanimation() {
    window.addEventListener('wheel', function (dets) {
        if (dets.deltaY > 0) {
            gsap.to(".marquee", {
                transform: 'translateX(-200%)',
                duration: 4,
                repeat: -1,
                ease: "none"

            })
            gsap.to('.marquee img', {
                rotate: 180,
            })

        }
        else {
            gsap.to(".marquee", {
                transform: 'translateX(0%)',
                duration: 4,
                repeat: -1,
                ease: "none"


            })
            gsap.to('.marquee img', {
                rotate: 0,
            })
        }
    }
    )

}
marqueeanimation()
function footerAnimation() {
    var t3 = gsap.timeline({
        scrollTrigger: {
            trigger: "footer",
            scroller: "body",
            start: "top 70%",
        }
    });

    t3.from(".footer-container", {
        y: 100,
        opacity: 0,
        duration: 0.8,
    });
}
footerAnimation();