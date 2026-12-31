"use strict";

/* Classroom discussion prompts — a curated, original prompt bank.
   No AI generation, no sign-up, nothing uploaded. Favourites are the
   only thing stored, in this browser's localStorage.
   Pure helpers first so they can be unit-tested in Node. */

var CATEGORIES = {
  "would-you-rather": {
    label: "Would You Rather",
    starters: ["I would choose … because …", "The strongest reason for the other choice is …", "I would change my mind if …"]
  },
  "ethics-choices": {
    label: "Ethics & Choices",
    starters: ["I think the fairest choice is … because …", "Someone affected by this might feel …", "A rule that would help here is …"]
  },
  "science-nature": {
    label: "Science & Nature",
    starters: ["My evidence for that is …", "We could test this by …", "Another explanation could be …"]
  },
  "history-society": {
    label: "History & Society",
    starters: ["Life then was different because …", "From that person's point of view …", "This still matters today because …"]
  },
  "books-stories": {
    label: "Books & Stories",
    starters: ["The moment that shows this is when …", "If the character had chosen differently …", "The author wants us to notice …"]
  },
  "money-work": {
    label: "Money & Work",
    starters: ["The cost I had not thought of is …", "A fair price would take account of …", "In the long run, this choice …"]
  },
  "technology": {
    label: "Technology",
    starters: ["This helps people by …", "A risk we should plan for is …", "The rule I would set is … because …"]
  },
  "kindness-community": {
    label: "Kindness & Community",
    starters: ["A small action that could help is …", "I would feel … if I were in that place.", "Our class could agree to …"]
  }
};

/* age: "younger" (about 7–11), "older" (about 12+), "all" (either band).
   12 prompts per category, 96 in total, written for this site. */
var PROMPTS = [
  /* Would You Rather */
  ["would-you-rather", "younger", "Would you rather read in a treehouse or in a blanket fort? What would you put inside it?"],
  ["would-you-rather", "older", "Would you rather have an extra hour every day or one extra day every month? How would you actually use it?"],
  ["would-you-rather", "all", "Would you rather explore the deep ocean or the surface of the Moon? What would you hope to find?"],
  ["would-you-rather", "younger", "Would you rather have shoes that bounce or a coat that keeps you dry in any rain? When would each one help most?"],
  ["would-you-rather", "older", "Would you rather be able to speak every language or play every musical instrument? Which would change your life more?"],
  ["would-you-rather", "all", "Would you rather travel by train through mountains or by boat along a river? What would you watch for on the way?"],
  ["would-you-rather", "younger", "Would you rather plant a garden that grows giant pumpkins or one that grows flowers in every colour? Who would you share it with?"],
  ["would-you-rather", "older", "Would you rather give up videos for a month or give up games for a month? What would fill the time instead?"],
  ["would-you-rather", "all", "Would you rather learn to cook one dish perfectly or cook ten dishes quite well? Why?"],
  ["would-you-rather", "younger", "Would you rather have a library card for every library in the world or a ticket to visit any museum? What would you choose first?"],
  ["would-you-rather", "older", "Would you rather know the result of every exam before you take it or never need to revise again? What would each do to your effort?"],
  ["would-you-rather", "all", "Would you rather spend a school day learning outdoors or spend it teaching a younger class? What would you plan?"],

  /* Ethics & Choices */
  ["ethics-choices", "younger", "You find a pencil case with no name on it and a favourite pen inside. What is the fairest thing to do, and why?"],
  ["ethics-choices", "older", "A friend asks you to copy their homework answers because they were ill. Where is the line between helping and cheating?"],
  ["ethics-choices", "all", "Your group has one job nobody wants. What is a fair way to share it over the term?"],
  ["ethics-choices", "younger", "A new student is sitting alone at lunch while your friends wave you over. What could you do that helps everyone?"],
  ["ethics-choices", "older", "Should a school ever read students' messages to keep them safe? What rules would make that fair or unfair?"],
  ["ethics-choices", "all", "You promised to keep a secret, but keeping it might let someone get hurt. What should matter most?"],
  ["ethics-choices", "younger", "There is one last slice of cake and two people who both missed out yesterday. How should it be shared?"],
  ["ethics-choices", "older", "Is it ever right to break a rule to help someone? Give an example and explain where you would stop."],
  ["ethics-choices", "all", "A classmate is blamed for something you saw someone else do. What do you owe each person in that moment?"],
  ["ethics-choices", "younger", "Your team can win a game by not mentioning a scoring mistake. What would a good sport do?"],
  ["ethics-choices", "older", "Should people be rewarded for returning lost money, or is honesty its own reward? What would a reward change?"],
  ["ethics-choices", "all", "When a friend tells a joke that upsets someone else, what is the kindest honest response?"],

  /* Science & Nature */
  ["science-nature", "younger", "Why do you think some seeds travel on the wind while others are carried by animals? How could we test your idea?"],
  ["science-nature", "older", "If a town had to choose between saving water and keeping its parks green in a drought, what evidence should decide it?"],
  ["science-nature", "all", "What do you think would happen to a pond if all the frogs disappeared for a year?"],
  ["science-nature", "younger", "How does a spider know where to build its web? What clues might it use?"],
  ["science-nature", "older", "Should scientists bring back an extinct species if they could? What could go right and what could go wrong?"],
  ["science-nature", "all", "Why does the Moon look bigger near the horizon than high in the sky? How could you check whether it really is bigger?"],
  ["science-nature", "younger", "What makes a good home for a hedgehog, a bee and a frog? How are their needs different?"],
  ["science-nature", "older", "A new material is strong but cannot be recycled. When, if ever, is it still worth using?"],
  ["science-nature", "all", "If plants could talk to each other, what do you think they would warn each other about? What real signals do they already send?"],
  ["science-nature", "younger", "Why do puddles disappear faster on a windy day than on a still day?"],
  ["science-nature", "older", "Who should decide how much fishing is allowed in an ocean — and what should happen when the science is uncertain?"],
  ["science-nature", "all", "What is one thing in nature that looks simple but is actually complicated when you look closely?"],

  /* History & Society */
  ["history-society", "younger", "What would school be like if there were no clocks? How would the day be organised?"],
  ["history-society", "older", "Should old buildings always be saved, even when a town needs the land for homes? Who should decide?"],
  ["history-society", "all", "What object from your life today would confuse someone 200 years from now, and what would it tell them about us?"],
  ["history-society", "younger", "How did people send urgent messages before phones? Which old method would still work in a power cut?"],
  ["history-society", "older", "When a statue honours someone whose actions we now judge harshly, what are the fair options for a town?"],
  ["history-society", "all", "Why do towns grow beside rivers and roads? What would make people leave a place they love?"],
  ["history-society", "younger", "What jobs existed 100 years ago that have almost vanished? What replaced them?"],
  ["history-society", "older", "Should voting be compulsory? What would it change about who governments listen to?"],
  ["history-society", "all", "What is one rule in your school that exists because of something that happened long ago? Is it still needed?"],
  ["history-society", "younger", "If you could ask a child from 100 years ago three questions, what would you ask and why?"],
  ["history-society", "older", "How should a country remember a war — with celebration, mourning, or something else? Who is the remembering for?"],
  ["history-society", "all", "What makes a place feel like home to the people who live there?"],

  /* Books & Stories */
  ["books-stories", "younger", "If you could step into a story for one day, which scene would you visit — and what would you be careful not to change?"],
  ["books-stories", "older", "Can a villain be the most interesting character in a book? What makes readers keep turning pages for them?"],
  ["books-stories", "all", "What makes a first sentence make you want to read the second one? Invent one and test it on your partner."],
  ["books-stories", "younger", "Should every story have a happy ending? When is a sad or surprising ending better?"],
  ["books-stories", "older", "If a book's narrator might be lying, how do readers decide what to believe?"],
  ["books-stories", "all", "Which character from a book you know would make a good classmate, and which would cause chaos? Why?"],
  ["books-stories", "younger", "What would happen if the animals in a story could talk back to the humans?"],
  ["books-stories", "older", "Should classic books be rewritten in modern language for new readers? What is gained and what is lost?"],
  ["books-stories", "all", "How can a picture in a book tell part of the story that the words never say?"],
  ["books-stories", "younger", "Invent a title for a story about a lost umbrella. What do you think happens in chapter one?"],
  ["books-stories", "older", "Does knowing an author's life change how you read their book? Should it?"],
  ["books-stories", "all", "What is the difference between a story that is exciting and a story that stays with you afterwards?"],

  /* Money & Work */
  ["money-work", "younger", "If your class had a small amount of money to spend together, how should you decide what to buy?"],
  ["money-work", "older", "Should every job pay the same, or should harder or rarer skills earn more? What would each choice do to people's effort?"],
  ["money-work", "all", "What is the difference between needing something and wanting it? Where does a phone sit, and why?"],
  ["money-work", "younger", "Why do shops put sweets near the till? Is that fair to shoppers?"],
  ["money-work", "older", "A company can make a product cheaply by paying workers very little. What should buyers and governments do?"],
  ["money-work", "all", "If you earned money helping a neighbour, would you save it, spend it or share it? What would change your answer?"],
  ["money-work", "younger", "What jobs keep a school running that students rarely notice? How could we thank those people properly?"],
  ["money-work", "older", "Should a four-day working week be tried everywhere? Who might gain and who might lose?"],
  ["money-work", "all", "Why does the same bottle of water cost more at an airport than at a corner shop? Is that fair?"],
  ["money-work", "younger", "If you opened a stall at a school fair, what would you sell and how would you set the price?"],
  ["money-work", "older", "Is borrowing money ever a wise choice? What questions should someone ask before borrowing?"],
  ["money-work", "all", "What skills do you think every adult should have, whatever job they do?"],

  /* Technology */
  ["technology", "younger", "If a robot could do one chore in your home, which would you choose — and which chore should people keep doing themselves?"],
  ["technology", "older", "Should social media accounts have a minimum age? What would a fair rule look like, and who would enforce it?"],
  ["technology", "all", "What is one problem technology solved and one new problem it created?"],
  ["technology", "younger", "How would you explain the internet to someone who has never seen a computer?"],
  ["technology", "older", "If an app is free, what might you be paying with instead of money? When is that a fair trade?"],
  ["technology", "all", "Should classrooms have a phone-free rule? What exceptions, if any, make sense?"],
  ["technology", "younger", "What would a kind robot teacher be good at, and what would it never understand?"],
  ["technology", "older", "Who is responsible when a self-driving car makes a mistake — the owner, the maker or the software? Why?"],
  ["technology", "all", "Which invention from the last 50 years would be hardest to give up for a week? What would you miss most?"],
  ["technology", "younger", "If you could invent an app that helps your class, what would it do and what would it never do?"],
  ["technology", "older", "Should AI-generated work be labelled wherever it appears? What would the label need to say to be useful?"],
  ["technology", "all", "What rules should a family or class agree on for screens at mealtimes and bedtime?"],

  /* Kindness & Community */
  ["kindness-community", "younger", "What is a small kind thing that takes less than a minute but can change someone's whole day?"],
  ["kindness-community", "older", "How can a community welcome new families so they feel they belong, not just that they are allowed in?"],
  ["kindness-community", "all", "When someone is left out of a game, whose job is it to notice — and what is the best way to invite them in?"],
  ["kindness-community", "younger", "What makes a good neighbour? What would your street be like if everyone did one of those things?"],
  ["kindness-community", "older", "Is it better to give money to charity or to volunteer your time? What does each do that the other cannot?"],
  ["kindness-community", "all", "How should a class welcome a student who joins halfway through the year?"],
  ["kindness-community", "younger", "What could our class do to make the playground a happier place for younger children?"],
  ["kindness-community", "older", "When a public space is shared by teenagers, toddlers and older people, what rules keep it fair for everyone?"],
  ["kindness-community", "all", "Why is saying sorry sometimes harder than fixing the mistake itself? What makes an apology feel real?"],
  ["kindness-community", "younger", "Who helps your community every week without being famous for it? How could we find out more about what they do?"],
  ["kindness-community", "older", "Should students have to do community service to graduate? What would make it meaningful rather than a box to tick?"],
  ["kindness-community", "all", "What is one thing our class could do this month that would make someone outside the class smile?"]
].map(function (row, i) {
  return { id: i, category: row[0], age: row[1], text: row[2] };
});

function filterPrompts(prompts, category, ageBand) {
  return prompts.filter(function (p) {
    if (category && category !== "all" && p.category !== category) return false;
    if (ageBand && ageBand !== "all" && p.age !== ageBand && p.age !== "all") return false;
    return true;
  });
}

/* Fisher–Yates shuffle; rng is injectable so tests are deterministic. */
function shuffled(items, rng) {
  var rand = typeof rng === "function" ? rng : Math.random;
  var out = items.slice();
  for (var i = out.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}

/* A deck deals every matching prompt once before any repeat. When it is
   reshuffled, the first card is never the prompt just shown (if avoidable). */
function createDeck(prompts, rng) {
  var pool = prompts.slice();
  var cards = shuffled(pool, rng);
  var index = 0;
  var lastId = null;
  function reshuffle() {
    cards = shuffled(pool, rng);
    if (cards.length > 1 && cards[0].id === lastId) {
      var tmp = cards[0]; cards[0] = cards[1]; cards[1] = tmp;
    }
    index = 0;
  }
  return {
    size: pool.length,
    remaining: function () { return cards.length - index; },
    next: function () {
      if (!pool.length) return null;
      if (index >= cards.length) reshuffle();
      var card = cards[index++];
      lastId = card.id;
      return card;
    },
    /* Draw n prompts with no duplicates inside the list, even when the
       deck runs out part-way and has to be reshuffled. */
    drawList: function (n) {
      var out = [];
      var seen = {};
      var guard = 0;
      while (out.length < Math.min(n, pool.length) && guard++ < pool.length * 4 + 10) {
        var card = this.next();
        if (!card) break;
        if (seen[card.id]) continue;
        seen[card.id] = true;
        out.push(card);
      }
      return out;
    }
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { CATEGORIES, PROMPTS, filterPrompts, shuffled, createDeck };
}

if (typeof document !== "undefined") {
  (function initDiscussion() {
    var FAV_KEY = "devtech.discussionFavourites.v1";
    var els = {
      category: document.getElementById("discussion-category"),
      age: document.getElementById("discussion-age"),
      next: document.getElementById("discussion-next"),
      favourite: document.getElementById("discussion-favourite"),
      copyPrompt: document.getElementById("discussion-copy-prompt"),
      list5: document.getElementById("discussion-list-5"),
      list10: document.getElementById("discussion-list-10"),
      copyList: document.getElementById("discussion-copy-list"),
      printList: document.getElementById("discussion-print-list"),
      clearFavourites: document.getElementById("discussion-clear-favourites"),
      stage: document.getElementById("discussion-stage"),
      promptText: document.getElementById("discussion-prompt"),
      promptMetaCategory: document.getElementById("discussion-meta-category"),
      promptMetaAge: document.getElementById("discussion-meta-age"),
      starters: document.getElementById("discussion-starters"),
      remaining: document.getElementById("discussion-remaining"),
      status: document.getElementById("discussion-status"),
      listWrap: document.getElementById("discussion-list-wrap"),
      list: document.getElementById("discussion-list"),
      favouritesWrap: document.getElementById("discussion-favourites-wrap"),
      favourites: document.getElementById("discussion-favourites"),
      fullscreen: document.getElementById("discussion-fullscreen")
    };
    if (!els.stage || !els.next) return;

    var deck = null;
    var current = null;
    var currentList = [];

    function ageLabel(age) {
      if (age === "younger") return "Younger (about 7–11)";
      if (age === "older") return "Older (about 12+)";
      return "All ages";
    }
    function setStatus(msg, ok) {
      els.status.textContent = msg || "";
      els.status.className = "status" + (msg ? (ok ? " ok" : " warn") : "");
    }
    function loadFavourites() {
      try {
        var raw = localStorage.getItem(FAV_KEY);
        var ids = raw ? JSON.parse(raw) : [];
        return Array.isArray(ids) ? ids.filter(function (id) { return PROMPTS[id]; }) : [];
      } catch (e) { return []; }
    }
    function saveFavourites(ids) {
      try { localStorage.setItem(FAV_KEY, JSON.stringify(ids)); } catch (e) { /* private mode */ }
    }
    function renderFavourites() {
      var ids = loadFavourites();
      els.favouritesWrap.hidden = ids.length === 0;
      els.favourites.innerHTML = "";
      ids.forEach(function (id) {
        var li = document.createElement("li");
        li.textContent = PROMPTS[id].text;
        els.favourites.appendChild(li);
      });
    }
    function renderPrompt(prompt) {
      current = prompt;
      els.promptText.textContent = prompt.text;
      els.promptMetaCategory.textContent = CATEGORIES[prompt.category].label;
      els.promptMetaAge.textContent = ageLabel(prompt.age);
      els.starters.innerHTML = "";
      CATEGORIES[prompt.category].starters.forEach(function (s) {
        var li = document.createElement("li");
        li.textContent = s;
        els.starters.appendChild(li);
      });
      els.remaining.textContent = deck.remaining() + " of " + deck.size +
        " prompts left before this set repeats";
    }
    function newDeck(showFirst) {
      var pool = filterPrompts(PROMPTS, els.category.value, els.age.value);
      deck = createDeck(pool);
      if (showFirst) renderPrompt(deck.next());
    }
    function copyText(text, doneMsg) {
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "absolute";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        setStatus(ok ? doneMsg : "Copy did not work in this browser — select the text and copy it manually.", ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { setStatus(doneMsg, true); }, fallback);
      } else {
        fallback();
      }
    }
    function renderList() {
      els.listWrap.hidden = currentList.length === 0;
      els.list.innerHTML = "";
      currentList.forEach(function (p) {
        var li = document.createElement("li");
        li.textContent = p.text;
        els.list.appendChild(li);
      });
    }
    function makeList(n) {
      currentList = deck.drawList(n);
      renderList();
      if (currentList.length) renderPrompt(currentList[currentList.length - 1]);
      setStatus("Made a list of " + currentList.length + " prompts with no repeats. Copy it or print it below.", true);
      els.listWrap.scrollIntoView({ block: "nearest" });
    }

    els.next.addEventListener("click", function () {
      renderPrompt(deck.next());
      setStatus("");
    });
    els.category.addEventListener("change", function () { newDeck(true); setStatus(""); });
    els.age.addEventListener("change", function () { newDeck(true); setStatus(""); });
    els.favourite.addEventListener("click", function () {
      if (!current) return;
      var ids = loadFavourites();
      if (ids.indexOf(current.id) === -1) {
        ids.push(current.id);
        saveFavourites(ids);
        renderFavourites();
        setStatus("Saved to favourites on this device only.", true);
      } else {
        setStatus("That prompt is already in your favourites.", true);
      }
    });
    els.clearFavourites.addEventListener("click", function () {
      saveFavourites([]);
      renderFavourites();
      setStatus("Favourites cleared from this browser.", true);
    });
    els.copyPrompt.addEventListener("click", function () {
      if (current) copyText(current.text, "Prompt copied.");
    });
    els.list5.addEventListener("click", function () { makeList(5); });
    els.list10.addEventListener("click", function () { makeList(10); });
    els.copyList.addEventListener("click", function () {
      if (!currentList.length) { setStatus("Make a list of 5 or 10 first, then copy it."); return; }
      copyText(currentList.map(function (p, i) { return (i + 1) + ". " + p.text; }).join("\n"),
        "List copied — paste it into your lesson plan.");
    });
    els.printList.addEventListener("click", function () {
      if (!currentList.length) makeList(5);
      window.print();
    });
    els.fullscreen.addEventListener("click", function () {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (els.stage.requestFullscreen) {
        var p = els.stage.requestFullscreen();
        if (p && p.catch) p.catch(function () { setStatus("Fullscreen was blocked by the browser — the prompt above is still projector-sized."); });
      }
    });

    newDeck(true);
    renderFavourites();
  })();
}
