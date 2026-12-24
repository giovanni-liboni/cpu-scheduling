CPU scheduling practice
=======================

A web page for learning CPU scheduling: SJF, SRTF, FCFS, HRRN and round robin. Enter a set of processes to compare the schedules, or fill one in yourself and get the reason behind each decision.

It is plain HTML, CSS and JavaScript with no build step or dependencies. To put it on a website, host `index.html`, `style.css`, `app.js`, `tour.js` and `scheduler.js` in the same folder.

## Development

```sh
npx http-server   # then open http://localhost:8080
node --test       # Node 22.7 or later
```

The page uses JavaScript modules, so it needs a web server: opening `index.html` from disk does not work.

## Original version

This replaces a 2013 Java desktop program, [processscheduler](https://github.com/giovanni-liboni/processscheduler). Its schedules can differ from the web version, which fixes tie-breaking, the HRRN ratio and round robin queueing.

By [Giovanni Liboni](mailto:giovanni.liboni@live.com).
