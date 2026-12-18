const genreSelect = document.querySelector('#genre');
const recommendButton = document.querySelector('#recommend-button');
const status = document.querySelector('#status');
const recommendation = document.querySelector('#recommendation');
const movieTitle = document.querySelector('#movie-title');
const movieGenre = document.querySelector('#movie-genre');
const movieYear = document.querySelector('#movie-year');
const moviePoster = document.querySelector('#movie-poster');
const movieDescription = document.querySelector('#movie-description');
const movieLink = document.querySelector('#movie-link');

const movieGenres = {
  drama: { label: '드라마', id: 'Q130232' },
  comedy: { label: '코미디', id: 'Q40831' },
  scifi: { label: 'SF', id: 'Q24925' },
  animation: { label: '애니메이션', id: 'Q202866' },
  adventure: { label: '모험', id: 'Q319221' }
};
const wikidataEndpoint = 'https://query.wikidata.org/sparql';

async function loadMovies(genre) {
  const genreInfo = movieGenres[genre];
  const query = `
    SELECT ?film ?filmLabel ?koreanLabel ?releaseDate ?image ?imdbId ?description WHERE {
      ?film wdt:P31 wd:Q11424;
            wdt:P136 wd:${genreInfo.id};
            rdfs:label ?filmLabel.
      FILTER(LANG(?filmLabel) = "en")
      OPTIONAL {
        ?film rdfs:label ?koreanLabel.
        FILTER(LANG(?koreanLabel) = "ko")
      }
      OPTIONAL { ?film wdt:P577 ?releaseDate. }
      OPTIONAL { ?film wdt:P18 ?image. }
      OPTIONAL { ?film wdt:P345 ?imdbId. }
      OPTIONAL {
        ?film schema:description ?description.
        FILTER(LANG(?description) = "en")
      }
    }
    LIMIT 80
  `;
  const url = new URL(wikidataEndpoint);
  url.searchParams.set('query', query);
  url.searchParams.set('format', 'json');

  const response = await fetch(url, {
    headers: { Accept: 'application/sparql-results+json' },
    cache: 'no-store'
  });
  if (!response.ok) {
    throw new Error(`영화 정보 조회 실패 (HTTP ${response.status})`);
  }

  const data = await response.json();
  if (!data.results || !Array.isArray(data.results.bindings)) {
    throw new Error('영화 정보 응답 형식이 올바르지 않습니다.');
  }

  const uniqueMovies = new Map();
  data.results.bindings.forEach(function (item) {
    if (!item.film || !item.filmLabel || uniqueMovies.has(item.film.value)) return;
    uniqueMovies.set(item.film.value, {
      title: item.koreanLabel ? item.koreanLabel.value : item.filmLabel.value,
      year: item.releaseDate ? item.releaseDate.value.slice(0, 4) : '',
      image: item.image ? item.image.value : '',
      imdbId: item.imdbId ? item.imdbId.value : '',
      description: item.description ? item.description.value : ''
    });
  });

  return Array.from(uniqueMovies.values());
}

async function recommendMovie() {
  const availableGenres = Object.keys(movieGenres);
  const selectedGenre = genreSelect.value === 'all'
    ? availableGenres[Math.floor(Math.random() * availableGenres.length)]
    : genreSelect.value;
  const genreInfo = movieGenres[selectedGenre];
  recommendButton.disabled = true;
  genreSelect.disabled = true;
  recommendation.hidden = true;
  status.textContent = 'Wikidata에서 영화 정보를 불러오는 중입니다.';

  try {
    const movies = await loadMovies(selectedGenre);
    if (movies.length === 0) {
      status.textContent = '해당 장르의 영화 정보를 찾지 못했습니다. 다른 장르를 선택해 주세요.';
      return;
    }

    const movie = movies[Math.floor(Math.random() * movies.length)];
    movieTitle.textContent = movie.title;
    movieGenre.textContent = `장르: ${genreInfo.label}`;
    movieYear.textContent = movie.year ? `${movie.year}년` : '개봉 연도 정보 없음';
    movieDescription.textContent = movie.description || '등록된 영화 설명이 없습니다.';

    const commonsImagePrefix = 'http://commons.wikimedia.org/';
    if (movie.image.startsWith(commonsImagePrefix)) {
      moviePoster.src = movie.image.replace(commonsImagePrefix, 'https://commons.wikimedia.org/');
      moviePoster.alt = `${movie.title} 포스터`;
      moviePoster.hidden = false;
    } else {
      moviePoster.removeAttribute('src');
      moviePoster.hidden = true;
    }

    const imdbId = /^tt\d+$/.test(movie.imdbId)
      ? movie.imdbId
      : '';
    if (imdbId) {
      movieLink.href = `https://www.imdb.com/title/${imdbId}/`;
      movieLink.hidden = false;
    } else {
      movieLink.removeAttribute('href');
      movieLink.hidden = true;
    }

    recommendation.hidden = false;
    status.textContent = '오늘의 추천 영화예요!';
  } catch (error) {
    status.textContent = `${error.message} 인터넷 연결을 확인하고 다시 시도해 주세요.`;
  } finally {
    recommendButton.disabled = false;
    genreSelect.disabled = false;
  }
}

recommendButton.addEventListener('click', recommendMovie);

moviePoster.addEventListener('error', function () {
  moviePoster.hidden = true;
  moviePoster.removeAttribute('src');
});
