public class Main {
    static double media(double a, double b) {
        return (a + b) / 2;
    }

    static boolean aprovado(double nota) {
        return nota >= 7;                 // a comparação já é boolean
    }

    static String conceito(double nota) {
        if (nota >= 9) {
            return "A";                   // return encerra aqui
        }
        if (nota >= 7) {
            return "B";
        }
        return "C";                       // caminho que sobra
    }

    public static void main(String[] args) {
        double m = media(8.0, 9.5);
        System.out.println("Média: " + m);
        System.out.println("Aprovado? " + aprovado(m));
        System.out.println("Conceito: " + conceito(m));
    }
}
