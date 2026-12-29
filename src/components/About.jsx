import logo from "../assets/logo.png";

export default function About() {
    return (
        <section id="about">

            {/* Application Information */}
            <div>
                <img
                    src={logo}
                    alt="LinguSync Logo"
                    width="100"
                    height="100"
                />

                <div>
                    <h2>LinguSync</h2>
                    <p>Your Local Translation Pipeline</p>
                    <button>Check Updates</button>
                </div>
            </div>

            {/* Additional Information */}
            <div>
                <p>Application Version</p>
                <p>Application Description</p>
            </div>

        </section>
    );
}