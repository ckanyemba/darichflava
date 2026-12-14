import Link from 'next/link';
import Truck from '@/components/Truck';
import Menu from '@/components/Menu';
import Stops from '@/components/Stops';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="herotext">
          <h1>We cook where the functions are</h1>
          <p>Order for pickup, get delivery in the Joburg CBD, or bring the whole truck to your event.</p>
          <div className="row">
            <a className="button" href="#menu">Order food</a>
            <Link className="button quiet" href="/events">Book the truck</Link>
          </div>
        </div>
        <Truck />
      </section>
      <section className="band" id="menu">
        <h2>Menu</h2>
        <Menu />
      </section>
      <section className="band teal" id="stops">
        <h2>Find the truck</h2>
        <Stops />
      </section>
      <section className="band red">
        <h2>Having a function?</h2>
        <p>Weddings, birthdays, markets, work lunches. Tell us the date and the crowd, and we will send you a quote.</p>
        <Link className="button" href="/events">Request a quote</Link>
      </section>
    </>
  );
}
