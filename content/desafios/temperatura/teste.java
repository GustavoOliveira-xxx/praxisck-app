public class TesteDesafio {
    public static void main(String[] args) {
        System.out.println("c2f(0) = " + Main.celsiusParaFahrenheit(0));
        System.out.println("c2f(37) = " + Math.round(Main.celsiusParaFahrenheit(37) * 10) / 10.0);
        System.out.println("f2c(212) = " + Main.fahrenheitParaCelsius(212));
        System.out.println("f2c(-40) = " + Main.fahrenheitParaCelsius(-40));
    }
}
