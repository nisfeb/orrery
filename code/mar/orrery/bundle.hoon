::  mar/orrery/bundle: an export bundle poked into main.sig for import.
::
::    Stored nowhere; used only on the internal poke from the import
::    request fiber to the writer. A noun passthrough: the shape check
::    lives in +cue-bundle in lib/orrery.
::
|_  n=*
++  grad  %noun
++  grow
  |%
  ++  noun  n
  --
++  grab
  |%
  ++  noun  *
  --
--
